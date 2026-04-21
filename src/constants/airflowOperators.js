// Categorised list of common Airflow operators.
// Used by the OperatorTypeSelector in CustomNode.

const SENSOR_SUFFIXES = ['Sensor', 'HttpSensor', 'ExternalTaskSensor', 'S3KeySensor', 'SqlSensor', 'FileSensor', 'TimeDeltaSensor']

const AIRFLOW_COLORS = {
  sensor: '#f59e0b',       // amber
  python: '#3b82f6',       // blue
  bash: '#10b981',         // emerald
  branch: '#8b5cf6',       // violet
  trigger: '#ec4899',      // pink
  sql: '#14b8a6',          // teal
  aws: '#f97316',          // orange
  gcp: '#2563eb',          // blue-600
  azure: '#06b6d4',        // cyan
  k8s: '#6366f1',          // indigo
  databricks: '#ef4444',   // red
  transfer: '#f43f5e',     // rose
  notification: '#eab308', // yellow
  empty: '#94a3b8',        // slate-400
  default: '#64748b',      // slate
}

export function getAirflowColor(operatorName) {
  const op = operatorName || ''
  if (SENSOR_SUFFIXES.some((s) => op.endsWith(s))) return AIRFLOW_COLORS.sensor
  const lo = op.toLowerCase()
  if (lo.includes('empty') || lo.includes('dummy')) return AIRFLOW_COLORS.empty
  if (lo.includes('python')) return AIRFLOW_COLORS.python
  if (lo.includes('bash')) return AIRFLOW_COLORS.bash
  if (lo.includes('branch')) return AIRFLOW_COLORS.branch
  if (lo.includes('trigger')) return AIRFLOW_COLORS.trigger
  if (lo.includes('sql') || lo.includes('postgres') || lo.includes('snowflake') || lo.includes('mysql') || lo.includes('teradata')) return AIRFLOW_COLORS.sql
  if (lo.includes('s3') || lo.includes('athena') || lo.includes('glue') || lo.includes('redshift') || lo.includes('lambda') || lo.includes('emr') || lo.includes('ecs') || lo.includes('eks') || lo.includes('sagemaker') || lo.includes('sqs') || lo.includes('sns') || lo.includes('stepfunction') || lo.includes('batch') || lo.includes('bedrock')) return AIRFLOW_COLORS.aws
  if (lo.includes('gcs') || lo.includes('bigquery') || lo.includes('dataproc') || lo.includes('dataflow') || lo.includes('beam') || lo.includes('cloudrun')) return AIRFLOW_COLORS.gcp
  if (lo.includes('azure') || lo.includes('wasb') || lo.includes('adls')) return AIRFLOW_COLORS.azure
  if (lo.includes('kubernetes') || lo.includes('k8s')) return AIRFLOW_COLORS.k8s
  if (lo.includes('databricks')) return AIRFLOW_COLORS.databricks
  if (lo.includes('sftp') || lo.includes('ssh') || lo.includes('docker') || lo.includes('http') || lo.includes('papermill') || lo.includes('spark') || lo.includes('livy')) return AIRFLOW_COLORS.transfer
  if (lo.includes('slack') || lo.includes('telegram') || lo.includes('discord') || lo.includes('dingding') || lo.includes('email')) return AIRFLOW_COLORS.notification
  return AIRFLOW_COLORS.default
}

export function getAirflowSubtype(operatorName) {
  const op = operatorName || ''
  if (SENSOR_SUFFIXES.some((s) => op.endsWith(s))) return 'sensor'
  const lo = op.toLowerCase()
  if (lo.includes('empty') || lo.includes('dummy')) return 'empty'
  if (lo.includes('branch')) return 'branch'
  if (lo.includes('trigger')) return 'trigger'
  if (lo.includes('sql') || lo.includes('postgres') || lo.includes('snowflake') || lo.includes('mysql') || lo.includes('teradata')) return 'sql'
  if (lo.includes('s3') || lo.includes('athena') || lo.includes('glue') || lo.includes('redshift') || lo.includes('lambda') || lo.includes('emr') || lo.includes('ecs') || lo.includes('eks') || lo.includes('sagemaker') || lo.includes('sqs') || lo.includes('sns') || lo.includes('stepfunction') || lo.includes('batch') || lo.includes('bedrock')) return 'aws'
  if (lo.includes('gcs') || lo.includes('bigquery') || lo.includes('dataproc') || lo.includes('dataflow') || lo.includes('beam') || lo.includes('cloudrun')) return 'gcp'
  if (lo.includes('azure') || lo.includes('wasb') || lo.includes('adls')) return 'azure'
  if (lo.includes('kubernetes') || lo.includes('k8s')) return 'k8s'
  if (lo.includes('databricks')) return 'databricks'
  if (lo.includes('sftp') || lo.includes('ssh') || lo.includes('docker') || lo.includes('http') || lo.includes('papermill') || lo.includes('spark') || lo.includes('livy')) return 'transfer'
  if (lo.includes('slack') || lo.includes('telegram') || lo.includes('discord') || lo.includes('dingding') || lo.includes('email')) return 'notification'
  return 'task'
}

export const AIRFLOW_OPERATORS = [
  {
    category: 'Core',
    operators: [
      'PythonOperator',
      'BashOperator',
      'EmptyOperator',
      'BranchPythonOperator',
      'ShortCircuitOperator',
      'PythonVirtualenvOperator',
      'ExternalPythonOperator',
      'BranchPythonVirtualenvOperator',
      'TriggerDagRunOperator',
      'LatestOnlyOperator',
      'EmailOperator',
      'SubDagOperator',
      'DummyOperator',
    ],
  },
  {
    category: 'TaskFlow',
    operators: [
      'PythonOperator (@task)',
      'BranchPythonOperator (@task.branch)',
      'BashOperator (@task.bash)',
      'PythonOperator (@setup)',
      'PythonOperator (@teardown)',
      'PythonVirtualenvOperator (@task.virtualenv)',
    ],
  },
  {
    category: 'Sensors',
    operators: [
      'ExternalTaskSensor',
      'HttpSensor',
      'SqlSensor',
      'DateTimeSensor',
      'TimeSensor',
      'TimeDeltaSensor',
      'PythonSensor',
      'FileSensor',
    ],
  },
  {
    category: 'SQL / Database',
    operators: [
      'SQLExecuteQueryOperator',
      'PostgresOperator',
      'SnowflakeOperator',
      'SnowflakeSqlApiOperator',
      'TeradataOperator',
      'MySQLToGCSOperator',
      'SQLColumnCheckOperator',
      'SQLTableCheckOperator',
    ],
  },
  {
    category: 'AWS',
    operators: [
      'S3CopyObjectOperator',
      'AthenaOperator',
      'GlueJobOperator',
      'GlueCrawlerOperator',
      'RedshiftDataOperator',
      'LambdaInvokeFunctionOperator',
      'EmrAddStepsOperator',
      'EmrCreateJobFlowOperator',
      'EmrServerlessStartJobOperator',
      'EcsRunTaskOperator',
      'EksCreateClusterOperator',
      'EksPodOperator',
      'SageMakerTrainingOperator',
      'SageMakerProcessingOperator',
      'SqsPublishOperator',
      'SnsPublishOperator',
      'StepFunctionStartExecutionOperator',
      'BatchOperator',
      'BedrockInvokeModelOperator',
    ],
  },
  {
    category: 'AWS Sensors',
    operators: [
      'SqsSensor',
      'S3KeySensor',
      'EksClusterStateSensor',
      'RedshiftClusterSensor',
      'EmrStepSensor',
      'GlueJobSensor',
      'GlueCrawlerSensor',
      'LambdaFunctionStateSensor',
      'StepFunctionExecutionSensor',
    ],
  },
  {
    category: 'GCP',
    operators: [
      'GCSCreateBucketOperator',
      'GCSDeleteBucketOperator',
      'GCSToGCSOperator',
      'GCSToBigQueryOperator',
      'LocalFilesystemToGCSOperator',
      'BigQueryInsertJobOperator',
      'BigQueryCreateTableOperator',
      'DataprocCreateClusterOperator',
      'DataprocSubmitJobOperator',
      'DataprocDeleteClusterOperator',
      'DataprocCreateBatchOperator',
      'DataflowTemplatedJobStartOperator',
      'BeamRunPythonPipelineOperator',
      'CloudRunExecuteJobOperator',
    ],
  },
  {
    category: 'Azure',
    operators: [
      'AzureDataFactoryRunPipelineOperator',
      'AzureBatchOperator',
      'AzureContainerInstancesOperator',
      'AzureCosmosInsertDocumentOperator',
      'AzureDataExplorerQueryOperator',
      'WasbDeleteBlobOperator',
    ],
  },
  {
    category: 'Kubernetes',
    operators: [
      'KubernetesPodOperator',
      'KubernetesJobOperator',
      'SparkKubernetesOperator',
    ],
  },
  {
    category: 'Databricks',
    operators: [
      'DatabricksSubmitRunOperator',
      'DatabricksRunNowOperator',
      'DatabricksNotebookOperator',
      'DatabricksSqlOperator',
      'DatabricksCopyIntoOperator',
    ],
  },
  {
    category: 'Transfer',
    operators: [
      'SFTPOperator',
      'SFTPToGCSOperator',
      'SSHOperator',
      'DockerOperator',
      'HttpOperator',
      'PapermillOperator',
      'SparkSubmitOperator',
      'LivyOperator',
    ],
  },
  {
    category: 'Notifications',
    operators: [
      'SlackWebhookOperator',
      'TelegramOperator',
      'DiscordWebhookOperator',
      'DingdingOperator',
    ],
  },
]

// Flat array for quick lookup / filtering
export const ALL_OPERATORS = AIRFLOW_OPERATORS.flatMap((g) => g.operators)

// All Airflow trigger rules
export const TRIGGER_RULES = [
  'all_success',
  'all_failed',
  'all_done',
  'all_skipped',
  'one_success',
  'one_failed',
  'one_done',
  'none_failed',
  'none_skipped',
  'none_failed_min_one_success',
  'dummy',
  'always',
]

// Most commonly used — shown as quick-pick pills at top of the selector
export const POPULAR_OPERATORS = [
  'PythonOperator',
  'BashOperator',
  'EmptyOperator',
  'PythonOperator (@task)',
  'BashOperator (@task.bash)',
  'SQLExecuteQueryOperator',
  'KubernetesPodOperator',
  'BranchPythonOperator',
  'ExternalTaskSensor',
  'TriggerDagRunOperator',
  'SnowflakeOperator',
  'HttpOperator',
]
