# How it works today (before the portal)

*Written by the operations team, September 2026*

- Each store sends a CSV sales file from its POS to a shared folder, into a subfolder named after the upload date.
- The online shopping app appends order events to a single file that keeps growing.
- Every morning an admin opens the store files in Excel with an old macro. The macro takes the 11th column as the sales value, sums it per store, and records it under the folder date.
- For online, the admin sums `gross_amount` minus `tax_amount` of the `order_paid` events per `event_time` date.
- The result is pasted into one recap file that is shared with all store managers and finance.
- There is no login per person, no change history, and no automatic check.
