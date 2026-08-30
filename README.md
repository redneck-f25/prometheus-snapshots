# prometheus-snapshots

This project started as "share Prometheus screenshots".

It evolved into a way to capture, preserve and replay
Prometheus investigations without exposing Prometheus itself.

## Snapshot architecture

### Modes

The same script supports both modes without parameters.
Mode detection is based on whether the first API request succeeds.

#### Recorder mode

  - API reachable
  - @capture directives execute PromQL queries
  - Results are persisted as immutable JSON snapshots

#### Viewer mode

  - API unavailable
  - @snapshot directives load persisted JSON snapshots
  - Prometheus UI is replayed from stored data

### Snapshots

  - Recorded Prometheus API request with additional metadata in json format.
  - Description and comments for a query are captured as PromQL code comments

### Stories
  - Collection of snapshots stored in a good old HTML file.
  - Parameter for Prometheus Mantine UI.

## Example Apache httpd Configuration

This is behind a TLS termination proxy

```apache
<VirtualHost *:83>
  ServerName https://prometheus.example.org:443
  RewriteEngine on

  DocumentRoot /var/www/prometheus-snapshots

  RewriteRule ^/api/ - [R=400]
  RewriteRule !^/(query|favicon.svg|(snapshots|stories)/.*|assets/index-[[:alnum:]]+\.(js|css))?$ - [F]
  RewriteCond %{QUERY_STRING} "!^g0.expr=[01]\+%23\+%40snapshot%3A\+" [NC]
  RewriteRule ^/query - [R=400]

  RewriteRule ^(/stories/.*)\.html $1 [R=301]
  RewriteRule ^/(snapshots|stories)/(....-..)(-..T.*) $1/$2/$2$3
  RewriteCond %{DOCUMENT_ROOT}$1.html -f
  RewriteRule ^(/stories/.*) $1.html

  ProxyPass         /snapshots/ !
  ProxyPass         /stories/   !
  ProxyPass         /  http://prometheus:9090/
  ProxyPassReverse  /  http://prometheus:9090/

  <Location />
    <If "%{REQUEST_METHOD} == 'GET'">
      Options Includes
      AddOutputFilterByType INFLATE;SUBSTITUTE;INCLUDES text/html
      Substitute "s`(<head(?:[[:space:]][^<>]*)?>)`$1<script src=\"https://redneck-f25.github.io/Spielplatz/Schnipsel/prometheus-snapshots.js\"></script>`i"
    </If>
  </Location>
</VirtualHost>

```

## Example Story File

- https://prometheus.example.org/stories/2026-08-23T082827Z-example-QptidDFx2uEd
- `/var/www/prometheus-snapshots/stories/2026-08/2026-08-23T082827Z-example-QptidDFx2uEd.html`

```html
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Prometheus Snapshot Story</title>
  <link rel="icon" href="data:;base64,iVBORw0KGgo=">
  <link rel="author" href="https://prometheus.example.org/query?...">

  <script class="prometheus-snapshot-story" type="application/json">
    {
      "version": 1,
      "id": "2026-08-23T082827Z-example-QptidDFx2uEd",
      "snapshots": [
        "# meta from the snapshot files with request removed"
      ]
    }
  </script>

</head>

<body>
</body>

</html>
```

## TODO

- make Mantine a drop target to PUT revised snapshots to the server through a CGI script
- add button to save story and snapshots locally at once
- add button to save story and snapshots as JSONL locally and replay when dropped over Mantine
- collapse query if longer than one line, expand on double click
- Should we keep the @capture annotation the get it restored when visiting author? Maybe prefix with an aditional `#`.
