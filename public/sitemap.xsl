<?xml version="1.0" encoding="UTF-8"?>
<!--
  Renders the sitemap in a browser.

  A 24,665-URL sitemap is not readable as XML by a person, and a person auditing this
  site is the main consumer of it. The stylesheet costs about a kilobyte and is
  fetched once per human visit, not once per crawler hit, because crawlers read the
  <loc> elements and ignore it.

  The file is plain text rather than generated: it is a viewer for a file that is
  already generated, and a second source of truth for the same data would be a
  second thing to keep correct.
-->
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:x="http://www.w3.org/1999/xhtml">

  <xsl:output method="html" encoding="UTF-8" indent="yes" />

  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Sitemap</title>
        <style>
          body { font: 14px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 60rem; padding: 0 1rem; }
          h1 { font-size: 1.4rem; }
          p { color: #5b6470; }
          table { border-collapse: collapse; width: 100%; }
          th, td { text-align: left; padding: .25rem .6rem; border-bottom: 1px solid #d8dde3; vertical-align: top; }
          th { background: #f5f7f9; position: sticky; top: 0; }
          td.loc { font-family: ui-monospace, monospace; font-size: .82rem; word-break: break-all; }
          td.alt { font-size: .78rem; color: #5b6470; }
          input { width: 100%; padding: .5rem; margin-bottom: 1rem; font: inherit;
                  border: 1px solid #d8dde3; border-radius: .3rem; }
          td.hide, th.hide { display: none; }
        </style>
      </head>
      <body>
        <h1>Sitemap</h1>
        <p>
          Every address this site publishes. Times are local civil time; the per-place
          accuracy figures are on each city page.
        </p>
        <input type="search" id="filter" placeholder="Filter by URL…" aria-label="Filter URLs" />
        <table>
          <thead>
            <tr>
              <th>URL</th>
              <th class="alt">lastmod</th>
              <th class="alt">alternates</th>
            </tr>
          </thead>
          <tbody>
            <xsl:for-each select="s:urlset/s:url">
              <tr>
                <td class="loc">
                  <a href="{s:loc}"><xsl:value-of select="s:loc" /></a>
                </td>
                <td class="alt"><xsl:value-of select="s:lastmod" /></td>
                <td class="alt">
                  <xsl:for-each select="x:link">
                    <xsl:value-of select="@hreflang" />
                    <xsl:if test="position() != last()">, </xsl:if>
                  </xsl:for-each>
                </td>
              </tr>
            </xsl:for-each>
          </tbody>
        </table>
        <script>
          // Filtering 24,000 rows by rewriting display on every keystroke is janky,
          // so the row is kept and only its class changes.
          document.getElementById('filter').addEventListener('input', function (e) {
            const q = e.target.value.toLowerCase();
            for (const row of document.querySelectorAll('tbody tr')) {
              row.classList.toggle('hide', q !== '' && !row.textContent.toLowerCase().includes(q));
            }
          });
        </script>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
