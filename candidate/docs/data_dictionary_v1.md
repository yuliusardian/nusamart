# Sales data dictionary (version 1)

*Last updated March 2024*

## Store sales files (`pos_batch`)

Each store uploads one CSV file after closing. Files land in a folder named after the upload date.

| Column | Description |
|---|---|
| txn_id | Transaction number from the POS |
| line_no | Line number within the transaction |
| store_id | Store code |
| pos_terminal | POS terminal code |
| pos_version | Version of the POS application |
| txn_time | Time of the transaction at the store |
| txn_type | SALE, RETURN, or VOID |
| sku | Product code |
| qty | Quantity |
| unit_price | Unit price |
| amount | Line value in rupiah |
| payment_method | Payment method |
| member_id | Member ID, if any |
| cashier_note | Free text note from the cashier |
| exported_at | Time the file was created |

## Online order events (`events`)

The app sends one event per order line.

| Column | Description |
|---|---|
| event_id | Event ID |
| event_type | order_paid or order_refunded |
| order_id, line_no | Order number and line |
| store_id | Store that fulfils the order |
| event_time | Time of the event (UTC) |
| received_at | Time the server received the event (UTC) |
| sku, qty | Product and quantity |
| gross_amount | Line value including tax |
| tax_amount | Tax value |
| member_id | Member ID, if any |
| customer | Customer contact for delivery |
