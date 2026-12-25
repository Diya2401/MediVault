"""Encrypted S3 bucket, DynamoDB tables, and Secrets Manager secret for MediVault."""

from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import (
    RemovalPolicy,
    Stack,
    aws_dynamodb as dynamodb,
    aws_s3 as s3,
    aws_secretsmanager as secretsmanager,
)
from constructs import Construct


class MediVaultDataStack(Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        self.records_bucket = s3.Bucket(
            self,
            "RecordsBucket",
            encryption=s3.BucketEncryption.S3_MANAGED,
            enforce_ssl=True,
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            versioned=True,
            cors=[
                s3.CorsRule(
                    allowed_methods=[s3.HttpMethods.PUT, s3.HttpMethods.GET],
                    allowed_origins=["*"],  # Lock to CloudFront domain in production
                    allowed_headers=["*"],
                    max_age=300,
                )
            ],
            lifecycle_rules=[
                s3.LifecycleRule(noncurrent_version_expiration=cdk.Duration.days(30))
            ],
            removal_policy=RemovalPolicy.RETAIN,
        )

        def _table(name: str, pk: str, sk: str | None = None) -> dynamodb.Table:
            sort_key = (
                dynamodb.Attribute(name=sk, type=dynamodb.AttributeType.STRING)
                if sk
                else None
            )
            return dynamodb.Table(
                self,
                name,
                partition_key=dynamodb.Attribute(name=pk, type=dynamodb.AttributeType.STRING),
                sort_key=sort_key,
                billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
                point_in_time_recovery_specification=dynamodb.PointInTimeRecoverySpecification(
                    point_in_time_recovery_enabled=True
                ),
                encryption=dynamodb.TableEncryption.AWS_MANAGED,
                removal_policy=RemovalPolicy.RETAIN,
            )

        self.records_table = _table("RecordsTable", "userId", "recordId")
        self.readings_table = _table("ReadingsTable", "userId", "readingId")
        self.packs_table = _table("VisitPacksTable", "userId", "packId")
        self.grants_table = _table("GrantsTable", "userId", "grantId")
        self.access_logs_table = _table("AccessLogsTable", "userId", "logId")
        self.reminders_table = _table("RemindersTable", "userId", "reminderId")
        self.call_logs_table = _table("CallLogsTable", "userId", "callId")
        self.webhook_events_table = _table("WebhookEventsTable", "providerEventId")

        # Populate HALLOO_API_KEY and HALLOO_WEBHOOK_SECRET in AWS console/CLI after deploy
        self.halloo_secret = secretsmanager.Secret(
            self,
            "HallooConverseSecret",
            description="Halloo Converse API key and fail-closed webhook bearer token for MediVault reminders.",
            generate_secret_string=secretsmanager.SecretStringGenerator(
                secret_string_template='{"HALLOO_API_KEY":"REPLACE_AFTER_DEPLOY"}',
                generate_string_key="HALLOO_WEBHOOK_SECRET",
                exclude_punctuation=True,
                password_length=40,
            ),
        )

        cdk.CfnOutput(self, "RecordsBucketName", value=self.records_bucket.bucket_name)
        cdk.CfnOutput(self, "HallooSecretArn", value=self.halloo_secret.secret_arn)
