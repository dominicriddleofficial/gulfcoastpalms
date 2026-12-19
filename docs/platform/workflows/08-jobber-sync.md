# Historical Jobber imports

The CRM reads imported jobs, clients, properties and assignments from the local database. Keep the source identifiers and business scope intact. The schedule combines native and imported visits. Customer history and analytics exclude duplicate mirrors by source ID.

Schedule and Analytics refresh from the CRM. Settings loads import counts when the archive opens. Only the owner can load the old import log. A past synchronization error does not indicate a current outage.

Both legacy endpoints retain authorization checks for cached clients. The status action reports a retired connection. Import, authorization and refresh requests return HTTP 410 without reading provider credentials, sending requests or writing records.

The database scheduler is independent of the website build. See [the operations checklist](../runbooks/03-jobber-stale.md) to verify its state.
