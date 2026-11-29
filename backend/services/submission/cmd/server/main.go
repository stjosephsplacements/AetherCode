package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/nats-io/nats.go"
	centralauthz "github.com/stjosephsplacements/AetherCode/libs/pkg/authz"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/authzprojection"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/buildinfo"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/config"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/database"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/httpauth"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/httpx"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/kms"
	localkms "github.com/stjosephsplacements/AetherCode/libs/pkg/kms/local"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/logging"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/messaging"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/ratelimit"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/storage"
	minioclient "github.com/stjosephsplacements/AetherCode/libs/pkg/storage/minio"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/telemetry"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/telemetry/dbmetrics"
	httpadapter "github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/http"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/judgecompletion"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/judgedispatch"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/proctorclient"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/projection"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/repo"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/adapters/violation"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/app"
	submissionconfig "github.com/stjosephsplacements/AetherCode/services/submission/internal/config"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/expiry"
	"github.com/stjosephsplacements/AetherCode/services/submission/internal/retention"
)

func main() {
	httpx.ExitIfHealthcheck()
	contextValue, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(contextValue); err != nil {
		slog.Error("service stopped", "error", err)
		os.Exit(1)
	}
}

func run(contextValue context.Context) error {
	serviceConfig, err := config.LoadService("submission")
	if err != nil {
		return err
	}
	logger, err := logging.New(serviceConfig.LogLevel)
	if err != nil {
		return err
	}
	otelShutdown, err := telemetry.InitProvider(contextValue, "submission", buildinfo.Version)
	if err != nil {
		logger.Warn("telemetry provider init failed, tracing disabled", "error", err)
	} else {
		defer func() {
			shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			otelShutdown(shutdownCtx)
		}()
	}
	databaseConfig, err := config.LoadDatabase("SUBMISSION")
	if err != nil {
		return err
	}
	pool, err := database.Open(contextValue, databaseConfig)
	if err != nil {
		return err
	}
	defer pool.Close()
	dbmetrics.Register("submission", pool)

	authzRuntime, err := centralauthz.LoadClientRuntime(serviceConfig.Environment)
	if err != nil {
		return err
	}
	authzClient, connection, err := centralauthz.DialClient(contextValue, authzRuntime)
	if err != nil {
		return err
	}
	defer func() { _ = connection.Close() }()
	authorizer, err := httpauth.New(authzClient, "submission")
	if err != nil {
		return err
	}

	store, err := repo.NewPostgres(pool)
	if err != nil {
		return err
	}

	// NOTE: Storage and KMS are optional. Set SUBMISSION_STORAGE_ENDPOINT and
	// SUBMISSION_KMS_LOCAL_KEY to enable saving candidate answers, which are
	// encrypted and stored here. Saving returns 503 Unavailable when these
	// variables are absent.
	var storageClient storage.Object
	var kmsClient kms.KeyManager
	if os.Getenv("SUBMISSION_STORAGE_ENDPOINT") != "" {
		storageCfg, storageErr := minioclient.LoadConfig("SUBMISSION_STORAGE")
		if storageErr != nil {
			return storageErr
		}
		storageClient, storageErr = minioclient.New(storageCfg)
		if storageErr != nil {
			return storageErr
		}
	}
	if os.Getenv("SUBMISSION_KMS_LOCAL_KEY") != "" {
		kmsCfg, kmsErr := localkms.LoadConfig("SUBMISSION")
		if kmsErr != nil {
			return kmsErr
		}
		kmsClient = localkms.New(kmsCfg)
	}

	submissionService, err := app.NewService(pool, store, storageClient, kmsClient)
	if err != nil {
		return err
	}
	readiness := store.Ping
	judgeCompletionRuntime, err := judgecompletion.LoadRuntime(serviceConfig.Environment)
	if err != nil {
		return err
	}
	var judgeCompletionWorker *judgecompletion.Worker
	judgeDispatchRuntime, err := judgedispatch.LoadRuntime(serviceConfig.Environment)
	if err != nil {
		return err
	}
	if judgeDispatchRuntime.Enabled && !judgeCompletionRuntime.Enabled {
		return fmt.Errorf("JUDGE_COMPLETION_ENABLED=true is required for Judge dispatch, which shares its endpoint and certificates")
	}
	var judgeDispatchWorker *judgedispatch.Worker

	messagingRuntime, err := messaging.LoadRuntime(serviceConfig.Environment)
	if err != nil {
		return err
	}
	if judgeCompletionRuntime.Enabled && messagingRuntime.URL == "" {
		return fmt.Errorf("NATS_URL is required when the Judge completion bridge is enabled")
	}
	if messagingRuntime.URL != "" {
		outbox, outboxErr := messaging.NewOutboxStore(pool, "app.outbox_events")
		if outboxErr != nil {
			return outboxErr
		}
		publisher, publisherErr := messaging.NewPublisher(contextValue, messagingRuntime.URL, serviceConfig.Name+"-outbox", outbox, logger)
		if publisherErr != nil {
			return publisherErr
		}
		go publisher.Run(contextValue)

		proctorConn, proctorConnErr := messaging.Connect(contextValue, messagingRuntime.URL, "submission-proctor")
		if proctorConnErr != nil {
			return fmt.Errorf("connect to NATS for proctor: %w", proctorConnErr)
		}
		defer proctorConn.Close()
		submissionService.WithSnapshotPublisher(&natsSnapshotPublisher{conn: proctorConn})

		if judgeCompletionRuntime.Enabled {
			adapterDatabaseConfig, adapterConfigErr := config.LoadDatabase("SUBMISSION_JUDGE_ADAPTER")
			if adapterConfigErr != nil {
				return adapterConfigErr
			}
			adapterPool, adapterPoolErr := database.Open(contextValue, adapterDatabaseConfig)
			if adapterPoolErr != nil {
				return adapterPoolErr
			}
			defer adapterPool.Close()
			adapterStore, adapterStoreErr := judgecompletion.NewStore(adapterPool)
			if adapterStoreErr != nil {
				return adapterStoreErr
			}
			judgeClient, judgeClientErr := judgecompletion.Dial(contextValue, judgeCompletionRuntime)
			if judgeClientErr != nil {
				return judgeClientErr
			}
			defer func() { _ = judgeClient.Close() }()
			// Run output (ADR-0021) is encrypted by Judge with the shared
			// platform key and decrypted here before it is recorded.
			runOutputs, runOutputsErr := judgecompletion.NewObjectOutputReader(storageClient, kmsClient)
			if runOutputsErr != nil {
				return runOutputsErr
			}
			// Assign the outer variable: readiness below checks this worker.
			var judgeWorkerErr error
			judgeCompletionWorker, judgeWorkerErr = judgecompletion.NewWorker(
				judgeClient, adapterStore, runOutputs, judgeCompletionRuntime, logger,
			)
			if judgeWorkerErr != nil {
				return judgeWorkerErr
			}
			if judgePullErr := judgeCompletionWorker.ProcessOnce(contextValue); judgePullErr != nil {
				return fmt.Errorf("initial Judge completion pull: %w", judgePullErr)
			}
			go judgeCompletionWorker.Run(contextValue)

			if judgeDispatchRuntime.Enabled {
				dispatchConnection, dispatchConnectionErr := judgecompletion.DialConnection(contextValue, judgeCompletionRuntime)
				if dispatchConnectionErr != nil {
					return dispatchConnectionErr
				}
				defer func() { _ = dispatchConnection.Close() }()
				dispatchStore, dispatchStoreErr := judgedispatch.NewStore(adapterPool)
				if dispatchStoreErr != nil {
					return dispatchStoreErr
				}
				var dispatchWorkerErr error
				judgeDispatchWorker, dispatchWorkerErr = judgedispatch.NewWorker(
					judgedispatch.NewClient(dispatchConnection, judgeCompletionRuntime.RPCTimeout),
					dispatchStore, judgeDispatchRuntime, logger,
				)
				if dispatchWorkerErr != nil {
					return dispatchWorkerErr
				}
				go judgeDispatchWorker.Run(contextValue)
			}
		}

		projectionDatabaseConfig, projectionConfigErr := config.LoadDatabase("SUBMISSION_PROJECTION")
		if projectionConfigErr != nil {
			return projectionConfigErr
		}
		projectionPool, projectionPoolErr := database.Open(contextValue, projectionDatabaseConfig)
		if projectionPoolErr != nil {
			return projectionPoolErr
		}
		defer projectionPool.Close()

		authzSnapshotStore, snapshotStoreErr := authzprojection.NewStore(projectionPool)
		if snapshotStoreErr != nil {
			return snapshotStoreErr
		}
		resyncProjection, resyncProjectionErr := authzprojection.NewResyncStore(projectionPool, "submission")
		if resyncProjectionErr != nil {
			return resyncProjectionErr
		}
		projectionStore, projectionStoreErr := projection.NewStore(projectionPool)
		if projectionStoreErr != nil {
			return projectionStoreErr
		}
		authzSnapshotConsumer, consumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-authz-snapshot",
			"submission_authz_snapshot_v1", authzprojection.SnapshotEventType, logger, authzSnapshotStore.Apply,
		)
		if consumerErr != nil {
			return consumerErr
		}
		resyncSnapshotSubject, resyncSubjectErr := authzprojection.ResyncSnapshotSubject("submission")
		if resyncSubjectErr != nil {
			return resyncSubjectErr
		}
		resyncSnapshotConsumer, resyncSnapshotConsumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-authz-resync-snapshots",
			"submission_authz_resync_snapshots_v1", resyncSnapshotSubject, logger, resyncProjection.ApplySnapshot,
		)
		if resyncSnapshotConsumerErr != nil {
			return resyncSnapshotConsumerErr
		}
		resyncCompletedSubject, resyncCompletedSubjectErr := authzprojection.ResyncCompletedSubject("submission")
		if resyncCompletedSubjectErr != nil {
			return resyncCompletedSubjectErr
		}
		resyncCompletedConsumer, resyncCompletedConsumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-authz-resync-completed",
			"submission_authz_resync_completed_v1", resyncCompletedSubject, logger, resyncProjection.ApplyCompleted,
		)
		if resyncCompletedConsumerErr != nil {
			return resyncCompletedConsumerErr
		}
		assignmentConsumer, consumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-assignment-snapshot",
			"submission_assignment_snapshot_v1", projection.AssignmentSnapshotEventType, logger, projectionStore.ApplyAssignmentSnapshot,
		)
		if consumerErr != nil {
			return consumerErr
		}
		assignmentConsumer.WithInboxCleaner(projectionStore.Inbox())
		judgeCompletionConsumer, consumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-judge-completion",
			"submission_judge_completed_v1", projection.JudgeCompletedEventType, logger, projectionStore.ApplyJudgeCompletion,
		)
		if consumerErr != nil {
			return consumerErr
		}
		proctorViolationConsumer, consumerErr := messaging.NewPullConsumer(
			contextValue, messagingRuntime.URL, serviceConfig.Name+"-proctor-violation-recorded",
			"submission_proctor_violation_recorded_v1", projection.ProctorViolationRecordedEventType, logger, projectionStore.ApplyProctorViolation,
		)
		if consumerErr != nil {
			return consumerErr
		}
		proctorViolationConsumer.WithInboxCleaner(projectionStore.Inbox())
		go proctorViolationConsumer.Run(contextValue)
		go authzSnapshotConsumer.Run(contextValue)
		go resyncSnapshotConsumer.Run(contextValue)
		go resyncCompletedConsumer.Run(contextValue)
		go assignmentConsumer.Run(contextValue)
		go judgeCompletionConsumer.Run(contextValue)
		resyncMonitor, resyncMonitorErr := authzprojection.NewResyncMonitor(
			resyncProjection, logger, publisher.Ready, authzSnapshotConsumer.Ready,
			resyncSnapshotConsumer.Ready, resyncCompletedConsumer.Ready,
		)
		if resyncMonitorErr != nil {
			return resyncMonitorErr
		}
		go resyncMonitor.Run(contextValue)

		priorReadiness := readiness
		readiness = func(readinessContext context.Context) error {
			if err := priorReadiness(readinessContext); err != nil {
				return err
			}
			if err := publisher.Ready(readinessContext); err != nil {
				return err
			}
			if err := authzSnapshotStore.Ping(readinessContext); err != nil {
				return err
			}
			if err := resyncProjection.Ping(readinessContext); err != nil {
				return err
			}
			if err := resyncProjection.Ready(readinessContext); err != nil {
				logger.Warn("authorization projection resync incomplete (non-blocking)", "error", err)
			}
			if err := projectionStore.Ping(readinessContext); err != nil {
				return err
			}
			if judgeCompletionWorker != nil {
				if err := judgeCompletionWorker.Ready(readinessContext); err != nil {
					return err
				}
			}
			if judgeDispatchWorker != nil {
				if err := judgeDispatchWorker.Ready(readinessContext); err != nil {
					return err
				}
			}
			if err := authzSnapshotConsumer.Ready(readinessContext); err != nil {
				return err
			}
			if err := resyncSnapshotConsumer.Ready(readinessContext); err != nil {
				return err
			}
			if err := resyncCompletedConsumer.Ready(readinessContext); err != nil {
				return err
			}
			if err := assignmentConsumer.Ready(readinessContext); err != nil {
				return err
			}
			if err := proctorViolationConsumer.Ready(readinessContext); err != nil {
				return err
			}
			return judgeCompletionConsumer.Ready(readinessContext)
		}
	}

	expiryRuntime, err := expiry.LoadRuntime(serviceConfig.Environment)
	if err != nil {
		return err
	}
	var expiryRunner *expiry.Runner
	var violationConsumer *messaging.PullConsumer
	if expiryRuntime.Enabled {
		expiryDatabaseConfig, expiryConfigErr := config.LoadDatabase("SUBMISSION_EXPIRY")
		if expiryConfigErr != nil {
			return expiryConfigErr
		}
		expiryPool, expiryPoolErr := database.Open(contextValue, expiryDatabaseConfig)
		if expiryPoolErr != nil {
			return expiryPoolErr
		}
		defer expiryPool.Close()
		expiryStore, expiryStoreErr := expiry.NewStore(expiryPool)
		if expiryStoreErr != nil {
			return expiryStoreErr
		}
		if expiryRoleErr := expiryStore.Ping(contextValue); expiryRoleErr != nil {
			return expiryRoleErr
		}
		if messagingRuntime.URL == "" {
			logger.Warn("proctor violation auto-submit is off: no NATS URL")
		} else {
			var violationConsumerErr error
			violationConsumer, violationConsumerErr = messaging.NewPullConsumer(
				contextValue, messagingRuntime.URL, serviceConfig.Name+"-proctor-violation",
				"submission_proctor_violation_v1", violation.EventType, logger, violation.Handler(expiryStore, logger),
			)
			if violationConsumerErr != nil {
				return violationConsumerErr
			}
			go violationConsumer.Run(contextValue)
		}
		var expiryRunnerErr error
		expiryRunner, expiryRunnerErr = expiry.NewRunner(expiryStore, expiryRuntime, logger)
		if expiryRunnerErr != nil {
			return expiryRunnerErr
		}
		if expiryOnceErr := expiryRunner.ProcessOnce(contextValue); expiryOnceErr != nil {
			return fmt.Errorf("initial attempt expiry cycle: %w", expiryOnceErr)
		}
		go expiryRunner.Run(contextValue)
	} else {
		logger.Warn("proctor violation auto-submit is off: the expiry worker is disabled")
	}

	var retentionRunner *retention.Runner
	retentionRuntime, retentionRuntimeErr := retention.LoadRuntime(serviceConfig.Environment)
	if retentionRuntimeErr != nil {
		return retentionRuntimeErr
	}
	if retentionRuntime.Enabled {
		retentionDatabaseConfig, retentionConfigErr := config.LoadDatabase("SUBMISSION_RETENTION")
		if retentionConfigErr != nil {
			return retentionConfigErr
		}
		retentionPool, retentionPoolErr := database.Open(contextValue, retentionDatabaseConfig)
		if retentionPoolErr != nil {
			return retentionPoolErr
		}
		defer retentionPool.Close()
		retentionStore, retentionStoreErr := retention.NewStore(retentionPool)
		if retentionStoreErr != nil {
			return retentionStoreErr
		}
		if retentionRoleErr := retentionStore.Ping(contextValue); retentionRoleErr != nil {
			return retentionRoleErr
		}
		var retentionRunnerErr error
		retentionRunner, retentionRunnerErr = retention.NewRunner(retentionStore, retentionRuntime, logger)
		if retentionRunnerErr != nil {
			return retentionRunnerErr
		}
		if retentionPurgeErr := retentionRunner.ProcessOnce(contextValue); retentionPurgeErr != nil {
			return fmt.Errorf("initial submission code-run retention purge: %w", retentionPurgeErr)
		}
		go retentionRunner.Run(contextValue)
	}

	priorReadiness := readiness
	readiness = func(readinessContext context.Context) error {
		if err := priorReadiness(readinessContext); err != nil {
			return err
		}
		if violationConsumer != nil {
			if err := violationConsumer.Ready(readinessContext); err != nil {
				return err
			}
		}
		if expiryRunner != nil {
			if err := expiryRunner.Ready(readinessContext); err != nil {
				return err
			}
		}
		if retentionRunner != nil {
			return retentionRunner.Ready(readinessContext)
		}
		return nil
	}

	rateLimitRuntime, err := submissionconfig.Load()
	if err != nil {
		return err
	}
	startAttemptLimiter, err := ratelimit.New(ratelimit.Config{
		Capacity:        float64(rateLimitRuntime.StartAttemptBurst),
		RefillPerSecond: float64(rateLimitRuntime.StartAttemptRate) / 3600.0,
		MaxEntries:      50000,
		IdleTTL:         2 * time.Hour,
	})
	if err != nil {
		return err
	}
	runCodeLimiter, err := ratelimit.New(ratelimit.Config{
		Capacity:        float64(rateLimitRuntime.RunCodeBurst),
		RefillPerSecond: float64(rateLimitRuntime.RunCodeRate) / 3600.0,
		MaxEntries:      50000,
		IdleTTL:         2 * time.Hour,
	})
	if err != nil {
		return err
	}
	if proctorURL := os.Getenv("SUBMISSION_PROCTOR_URL"); proctorURL != "" {
		proctorReader, proctorReaderErr := proctorclient.New(proctorURL, os.Getenv("SUBMISSION_PROCTOR_TOKEN"), 10*time.Second)
		if proctorReaderErr != nil {
			return fmt.Errorf("configure proctor evidence reader: %w", proctorReaderErr)
		}
		submissionService.WithViolationReader(proctorReader)
	}
	handler, err := httpadapter.NewHandler(serviceConfig.Name, submissionService, readiness, authorizer, startAttemptLimiter, runCodeLimiter)
	if err != nil {
		return err
	}
	return httpx.Serve(contextValue, serviceConfig, logger, telemetry.HTTPMiddleware("submission", handler))
}

type natsSnapshotPublisher struct{ conn *nats.Conn }

func (p *natsSnapshotPublisher) PublishSnapshot(_ context.Context, subject string, payload []byte) error {
	return p.conn.Publish(subject, payload)
}
