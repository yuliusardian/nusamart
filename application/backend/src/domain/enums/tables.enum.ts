/**
 * @description Enum representing different categories of tables:
 * - TB_M: Master
 * - TB_T: Transaction
 * - TB_H: History
 * - TB_R: Reference (or Report)
 */
export enum TableEnum {
  MASTER_USER = 'TB_M_USER',
  MASTER_STORE = 'TB_M_STORE',
  TRANSACTION_POS_LINE = 'TB_T_POS_LINE',
  TRANSACTION_ONLINE_EVENT = 'TB_T_ONLINE_EVENT',
  REPORT_DAILY_SALES = 'TB_R_DAILY_SALES',
  HISTORY_INGESTION_RUN = 'TB_H_INGESTION_RUN',
  HISTORY_DAILY_SALES_CHANGE = 'TB_H_DAILY_SALES_CHANGE',
}
