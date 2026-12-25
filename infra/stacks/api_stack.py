"""API Gateway HTTP API v2, Python 3.12 Lambdas, Textract, Bedrock & EventBridge Scheduler."""

from __future__ import annotations

from pathlib import Path

import aws_cdk as cdk
from aws_cdk import (
    Duration,
    Stack,
    aws_apigatewayv2 as apigw,
    aws_apigatewayv2_authorizers as authorizers,
    aws_apigatewayv2_integrations as integrations,
    aws_iam as iam,
    aws_lambda as _lambda,
    aws_s3 as s3,
    aws_s3_notifications as s3n,
    aws_scheduler as scheduler,
)
from constructs import Construct

from stacks.auth_stack import MediVaultAuthStack
from stacks.data_stack import MediVaultDataStack

BACKEND_CODE_PATH = str(Path(__file__).resolve().parents[2] / "backend")


class MediVaultApiStack(Stack):
    def __init__(
        self,
        scope: Construct,
        construct_id: str,
        *,
        data_stack: MediVaultDataStack,
        auth_stack: MediVaultAuthStack,
        **kwargs,
    ) -> None:
        super().__init__(scope, construct_id, **kwargs)

        bedrock_model_id = self.node.try_get_context("bedrockModelId") or "anthropic.claude-3-5-sonnet-20241022-v2:0"
        halloo_base_url = self.node.try_get_context("hallooBaseUrl") or "https://converse.tryhalloo.in"
        halloo_agent_uuid = self.node.try_get_context("hallooAgentUuid") or "medivault-reminder"
        halloo_mock_mode = str(self.node.try_get_context("hallooMockMode") or "true")
        halloo_call_mode = str(self.node.try_get_context("hallooCallMode") or "test")
        timezone_name = self.node.try_get_context("timezone") or "Asia/Kolkata"

        # Dedicated EventBridge Scheduler group for automated zero-human voice reminder calls
        scheduler_group = scheduler.CfnScheduleGroup(
            self,
            "ReminderSchedulerGroup",
            name="medivault-reminders",
        )

        common_env = {
            "TIMEZONE": timezone_name,
            "BEDROCK_MODEL_ID": bedrock_model_id,
            "RECORDS_BUCKET": data_stack.records_bucket.bucket_name,
            "RECORDS_TABLE": data_stack.records_table.table_name,
            "READINGS_TABLE": data_stack.readings_table.table_name,
            "PACKS_TABLE": data_stack.packs_table.table_name,
            "GRANTS_TABLE": data_stack.grants_table.table_name,
            "ACCESS_LOGS_TABLE": data_stack.access_logs_table.table_name,
            "REMINDERS_TABLE": data_stack.reminders_table.table_name,
            "CALL_LOGS_TABLE": data_stack.call_logs_table.table_name,
            "WEBHOOK_EVENTS_TABLE": data_stack.webhook_events_table.table_name,
            "SCHEDULER_GROUP_NAME": scheduler_group.name or "medivault-reminders",
            "HALLOO_BASE_URL": halloo_base_url,
            "HALLOO_AGENT_UUID": halloo_agent_uuid,
            "HALLOO_SECRET_ARN": data_stack.halloo_secret.secret_arn,
            "HALLOO_MOCK_MODE": halloo_mock_mode,
            "HALLOO_CALL_MODE": halloo_call_mode,
        }

        def _make_fn(fn_id: str, handler_path: str, timeout_s: int = 30, extra_env: dict | None = None) -> _lambda.Function:
            env = {**common_env, **(extra_env or {})}
            return _lambda.Function(
                self,
                fn_id,
                runtime=_lambda.Runtime.PYTHON_3_12,
                handler=handler_path,
                code=_lambda.Code.from_asset(
                    BACKEND_CODE_PATH,
                    exclude=["tests/*", ".env", ".env.*", "__pycache__/*"],
                ),
                timeout=Duration.seconds(timeout_s),
                memory_size=256,
                environment=env,
            )

        records_fn = _make_fn("ApiRecordsFn", "handlers.api_records.handler")
        processor_fn = _make_fn("RecordProcessorFn", "handlers.record_processor.handler", timeout_s=60)
        readings_fn = _make_fn("ApiReadingsFn", "handlers.api_readings.handler")
        packs_fn = _make_fn("ApiVisitPacksFn", "handlers.api_visit_packs.handler", timeout_s=45)
        dispatcher_fn = _make_fn("ReminderDispatcherFn", "handlers.reminder_dispatcher.handler", timeout_s=30)

        # Role assumed by EventBridge Scheduler to automatically invoke reminder_dispatcher
        scheduler_role = iam.Role(
            self,
            "SchedulerInvokeDispatcherRole",
            assumed_by=iam.ServicePrincipal("scheduler.amazonaws.com"),
        )
        dispatcher_fn.grant_invoke(scheduler_role)

        scheduler_env = {
            "REMINDER_DISPATCHER_ARN": dispatcher_fn.function_arn,
            "SCHEDULER_ROLE_ARN": scheduler_role.role_arn,
        }
        reminders_fn = _make_fn("ApiRemindersFn", "handlers.api_reminders.handler", extra_env=scheduler_env)
        webhook_fn = _make_fn("WebhookHallooFn", "handlers.webhook_halloo.handler", extra_env=scheduler_env)

        # Least-privilege data permissions
        data_stack.records_bucket.grant_read_write(records_fn)
        data_stack.records_bucket.grant_read(processor_fn)
        data_stack.records_table.grant_read_write_data(records_fn)
        data_stack.records_table.grant_read_write_data(processor_fn)
        data_stack.records_table.grant_read_data(packs_fn)
        data_stack.grants_table.grant_read_write_data(records_fn)
        data_stack.access_logs_table.grant_write_data(records_fn)

        data_stack.readings_table.grant_read_write_data(readings_fn)
        data_stack.readings_table.grant_read_data(packs_fn)

        data_stack.packs_table.grant_read_write_data(packs_fn)
        data_stack.grants_table.grant_read_write_data(packs_fn)
        data_stack.access_logs_table.grant_read_write_data(packs_fn)

        data_stack.reminders_table.grant_read_write_data(reminders_fn)
        data_stack.call_logs_table.grant_read_data(reminders_fn)

        data_stack.reminders_table.grant_read_data(dispatcher_fn)
        data_stack.call_logs_table.grant_read_write_data(dispatcher_fn)
        data_stack.halloo_secret.grant_read(dispatcher_fn)

        data_stack.webhook_events_table.grant_read_write_data(webhook_fn)
        data_stack.reminders_table.grant_read_data(webhook_fn)
        data_stack.call_logs_table.grant_read_write_data(webhook_fn)
        data_stack.halloo_secret.grant_read(webhook_fn)

        # Textract + Bedrock Converse IAM
        processor_fn.add_to_role_policy(
            iam.PolicyStatement(
                actions=["textract:DetectDocumentText"],
                resources=["*"],
            )
        )
        bedrock_policy = iam.PolicyStatement(
            actions=["bedrock:InvokeModel", "bedrock:Converse"],
            resources=["*"],
        )
        processor_fn.add_to_role_policy(bedrock_policy)
        packs_fn.add_to_role_policy(bedrock_policy)

        # EventBridge Scheduler CRUD IAM for reminders API + webhook auto-retry/snooze
        scheduler_policy = iam.PolicyStatement(
            actions=[
                "scheduler:CreateSchedule",
                "scheduler:GetSchedule",
                "scheduler:UpdateSchedule",
                "scheduler:DeleteSchedule",
            ],
            resources=[
                f"arn:aws:scheduler:{self.region}:{self.account}:schedule/{scheduler_group.name}/*"
            ],
        )
        pass_role_policy = iam.PolicyStatement(
            actions=["iam:PassRole"],
            resources=[scheduler_role.role_arn],
        )
        for fn in (reminders_fn, webhook_fn):
            fn.add_to_role_policy(scheduler_policy)
            fn.add_to_role_policy(pass_role_policy)

        # S3 upload -> Textract + Bedrock automatic trigger
        data_stack.records_bucket.add_event_notification(
            s3.EventType.OBJECT_CREATED,
            s3n.LambdaDestination(processor_fn),
            s3.NotificationKeyFilter(prefix="users/"),
        )

        # API Gateway HTTP API v2 with Cognito JWT Authorizer
        jwt_authorizer = authorizers.HttpJwtAuthorizer(
            "CognitoJwtAuthorizer",
            jwt_issuer=f"https://cognito-idp.{self.region}.amazonaws.com/{auth_stack.user_pool.user_pool_id}",
            jwt_audience=[auth_stack.user_pool_client.user_pool_client_id],
        )

        http_api = apigw.HttpApi(
            self,
            "MediVaultHttpApi",
            cors_preflight=apigw.CorsPreflightOptions(
                allow_headers=["Authorization", "Content-Type"],
                allow_methods=[
                    apigw.CorsHttpMethod.GET,
                    apigw.CorsHttpMethod.POST,
                    apigw.CorsHttpMethod.PUT,
                    apigw.CorsHttpMethod.DELETE,
                    apigw.CorsHttpMethod.OPTIONS,
                ],
                allow_origins=["*"],  # Lock to CloudFront origin in production
            ),
        )

        def _add_route(path: str, methods: list[apigw.HttpMethod], fn: _lambda.Function, *, auth: bool = True) -> None:
            safe_suffix = "".join(ch for ch in path.title() if ch.isalnum())
            http_api.add_routes(
                path=path,
                methods=methods,
                integration=integrations.HttpLambdaIntegration(f"{fn.node.id}{safe_suffix}", fn),
                authorizer=jwt_authorizer if auth else None,
            )

        _add_route("/api/records/upload-url", [apigw.HttpMethod.POST], records_fn)
        _add_route("/api/records", [apigw.HttpMethod.GET], records_fn)
        _add_route("/api/records/{id}", [apigw.HttpMethod.GET, apigw.HttpMethod.PUT, apigw.HttpMethod.DELETE], records_fn)
        _add_route("/api/records/{id}/verify", [apigw.HttpMethod.PUT], records_fn)

        _add_route("/api/readings", [apigw.HttpMethod.GET, apigw.HttpMethod.POST], readings_fn)
        _add_route("/api/readings/{id}", [apigw.HttpMethod.DELETE], readings_fn)

        _add_route("/api/visit-packs/suggest", [apigw.HttpMethod.POST], packs_fn)
        _add_route("/api/visit-packs", [apigw.HttpMethod.GET, apigw.HttpMethod.POST], packs_fn)
        _add_route("/api/visit-packs/{id}/grants", [apigw.HttpMethod.POST], packs_fn)
        _add_route("/api/grants/{id}/view", [apigw.HttpMethod.GET], packs_fn)
        _add_route("/api/grants/{id}/revoke", [apigw.HttpMethod.POST], packs_fn)

        _add_route("/api/reminders", [apigw.HttpMethod.GET, apigw.HttpMethod.POST], reminders_fn)
        _add_route("/api/reminders/{id}", [apigw.HttpMethod.PUT, apigw.HttpMethod.DELETE], reminders_fn)

        # Public route protected by fail-closed hmac.compare_digest Bearer auth inside webhook_fn
        _add_route("/webhooks/halloo", [apigw.HttpMethod.POST], webhook_fn, auth=False)

        cdk.CfnOutput(self, "HttpApiUrl", value=http_api.url or "")
        cdk.CfnOutput(self, "HallooWebhookUrl", value=f"{(http_api.url or '').rstrip('/')}/webhooks/halloo")
        cdk.CfnOutput(self, "SchedulerGroupName", value=scheduler_group.name or "medivault-reminders")
