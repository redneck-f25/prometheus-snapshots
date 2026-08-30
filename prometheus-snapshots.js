/******************************************************************************
 *                                                                            *
 * Copyright (C) 2026 BitCtrl Systems GmbH                                    *
 *                                                                            *
 * prometheus-snapshots.js                                                    *
 *                                                                            *
 * @author   Daniel Hammerschmidt <daniel.hammerschmidt@bitctrl.de>           *
 * @version  0.9.0+20263474 # format: YYYYWWDN                                *
 *                                                                            *
 *****************************************************************************/
'use strict';

/*
The customer doesn't care whether it follows coding
patterns, architectural principles, framework recommendations,
or current dogmas. The customer cares whether the system
reliably does its job before the next shift starts.

- A wise AI assistent -

PS: Don't negotiate with type terrorists.
*/

addEventListener('DOMContentLoaded', async (event) => {
  switch (location.pathname.slice(1).split('/')[0]) {
    case 'stories': {
      addEventListener('error', (event) => {
        document.body.innerHTML = `<strong>${event.message}</strong>`;
      });
      const story = JSON.parse(document.querySelector('script.prometheus-snapshot-story[type="application/json"]')?.textContent ?? 'null');
      let index = -1;
      const url = new URL('/query', location.origin);
      const searchParams = url.searchParams;
      const hashParams = new URLSearchParams();
      hashParams.set('story.id', story.id);
      document.body.appendChild(document.createElement('h1')).textContent = document.title;
      document.title += ' - ' + story.id;
      for (const snapshot of story.snapshots) {
        ++index;
        for (const [k, v] of Object.entries(snapshot.mantine.params)) {
          if (k === 'expr') {
            searchParams.set(`g${index}.${k}`, `0 # @snapshot: ${snapshot.id}`);
          } else {
            searchParams.set(`g${index}.${k}`, v);
          }
        }
      }
      url.hash = String(hashParams);
      if (location.hash === '#halt') {
        const $ul = document.body.appendChild(document.createElement('ul'));
        let $li, $a;
        $li = $ul.appendChild(document.createElement('li'));
        $a = $li.appendChild(document.createElement('a'));
        $a.href = location.pathname + location.search;
        $a.textContent = story.id;
        $a.addEventListener('click', (event) => {
          event.cancelBubble = true;
          event.preventDefault();
          location.replace(url);
        });
        const $author = document.querySelector('link[rel="author"]');
        if ($author?.href) {
          $li = $ul.appendChild(document.createElement('li'));
          $a = $li.appendChild(document.createElement('a'));
          $a.href = $author.href;
          $a.textContent = 'Visit author';
          $a.target = '_blank';
        }
        history.replaceState(null, '', location.pathname + location.search);
        return;
      }
      location.replace(url);
      break;
    }
    case 'query': {
      const hashParams = new URLSearchParams(location.hash.slice(1));
      const storyId = hashParams.get('story.id') ?? sessionStorage.getItem('snapshots.story.id');
      if (!storyId) {
        return;
      }
      sessionStorage.setItem('snapshots.story.id', storyId);
      setTimeout(() => {
        const homeAnchor = document.querySelector('a[href="/"]');
        homeAnchor.href = '/stories/' + storyId;
        homeAnchor.addEventListener('click', (event) => {
          event.cancelBubble = true;
          event.preventDefault();
          location.replace(event.currentTarget.href + '#halt');
        });
        homeAnchor.querySelector('.mantine-Text-root:last-of-type').textContent += 'Snapshots'
        for (const queryAnchor of document.querySelectorAll('a[href="/query"]')) {
          queryAnchor.href = '/stories/' + storyId;
          queryAnchor.addEventListener('click', (event) => {
            event.cancelBubble = true;
            event.preventDefault();
            location.replace(event.currentTarget.href + '#halt');
          });
          queryAnchor.querySelector('.mantine-Button-label').textContent = 'Share Story';
        }
      }, 0);
      if (!sessionStorage.getItem('snapshots.story.author')) {
        const response = await fetch('/stories/' + storyId);
        const responseText = await response.text();
        const storyDoc = await new DOMParser().parseFromString(responseText, 'text/html');
        const author = storyDoc.querySelector('link[rel="author"]')?.href || 'about:blank';
        sessionStorage.setItem('snapshots.story.author', author);
      }
      history.replaceState(null, '', location.pathname + location.search);
      break;
    }
  }
});

globalThis.fetch = ((fetch) => {
  let resolveReady /** @type {?Function} */ = null;
  let ready /** @type {boolean|Promise<void>} */ = false;
  let hasApi = false;
  let pendingInitialRequests = 1;

  function pwgen(length = 12) {
    // inspired by https://www.crockford.com/base32.html
    const alphabet = 'ACDEFGHJKMNPQRSTUVWXabcdefghijkmnopqrstuvwx234569';
    const cardinality = alphabet.length
    const quadruplyCardinality = 4 * cardinality;
    const result = [];

    while (result.length < length) {
      const bytes = new Uint8Array(2 * length);
      crypto.getRandomValues(bytes);

      for (const b of bytes) {
        if (b < quadruplyCardinality) {
          const symbol = alphabet[b % cardinality];
          if (result.length === 0 && !isNaN(+symbol)) {
            continue;
          }
          result.push(symbol);
          if (result.length === length) {
            return result.join('');
          }
        }
      }
    }
  }

  return async function guardedFetch(resource, options) {
    // Pass all non-API requests, like authentication proxy.
    if (!resource.startsWith('/api/')) {
      return fetch(resource, options);
    }
    // Detect if API is accessible.
    // Hold concurrent fetches until the first one either fails or succeeds.
    if (ready !== true) {
      if (ready === false) {
        ready = new Promise((resolve) => {
          resolveReady = () => {
            // Use `null` to fail loudly on accidental double completion.
            // In more complex state machines, consider `() => {}` instead.
            resolveReady = null;
            ready = true;
            resolve();
          };
        });
        const response = await fetch(resource, options);
        --pendingInitialRequests;
        resolveReady();
        if (response.ok) {
          hasApi = true;
          return new Promise((resolve) => (resolve(response)));
        } else {
          // Adjust UI for snapshot view only
          setTimeout(() => {
            // remove Status menu
            for (const btn of document.querySelectorAll('a[href="/alerts"]+button')) {
              btn.style.display = 'none';
            }
            // remove Alerts link
            for (const btn of document.querySelectorAll('a[href="/alerts"]')) {
              btn.style.display = 'none';
            }
            // hide Add query
            document.querySelector('main > div > button:last-of-type').style.display = 'none';
            setTimeout(() => {
              document.querySelector('button[title="Notifications"]').style.display = 'none';
              document.querySelector('div.mantine-Indicator-root').style.display = 'none';
            }, 0);
          }, 0);
        }
      } else {
        ++pendingInitialRequests;
        await ready;
        setTimeout(() => { --pendingInitialRequests; }, 0);
      }
    }

    const url = new URL(resource, location.origin);
    const params = url.searchParams;
    let query = String(params.get('query'));
    let { showSnapshotControls, snapshot } = /^(?<showSnapshotControls>[01]) # @snapshot: (?<snapshot>[^ ]+)/.exec(query)?.groups ?? {};
    showSnapshotControls = !!+showSnapshotControls;

    if (hasApi) {
      if (!snapshot) {
        try {
          // Pass requests if API is accessible, no capture is requested.
          // Do not capture initial requests from page reloads.
          if (!(pendingInitialRequests == 0 && query?.startsWith('# @capture: '))) {
            return fetch(resource, options);
          }

          const lines = query.split('\n');
          const firstLine = lines.shift();
          query = lines.join('\n');
          url.searchParams.set('query', query);

          const response = await fetch(resource, options);
          if (!response.ok) {
            return response;
          }
          const responseJson = await response.json();

          let mantineState = {};
          for (const [k, v] of new URLSearchParams(location.search)) {
            const { index, name } = /^[^\d]+(?<index>\d+)\.(?<name>.*)/.exec(k).groups;
            (mantineState[index] ?? (mantineState[index] = { index, params: {} })).params[name] = v;
          }

          let el = document.evaluate(`//*[text()="${firstLine}"]`, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
          let $stackRoot = el.parentElement;
          while (!$stackRoot.classList.contains('mantine-Stack-root')) {
            $stackRoot = $stackRoot.parentElement;
          }
          const mantineQueryIndex = Array.prototype.indexOf.call($stackRoot.parentNode.childNodes, $stackRoot);

          const meta = {
            snapshot: {
              version: 1,
              id: new Date().toISOString().replace(/:|\.\d+/g, '') + '-' + firstLine.split(' ')[2] + '-' + pwgen(),
              request: {
                origin: url.origin,
                path: url.pathname,
                params: Object.fromEntries(url.searchParams.entries()),
              },
              mantine: mantineState[mantineQueryIndex],
            },
          };

          // Remove @capture annotation. Should then be equal to `meta.snapshot.request.params.query`.
          meta.snapshot.mantine.params.expr = meta.snapshot.mantine.params.expr.split('\n').slice(1).join('\n');

          const indent = ' '.repeat(2);
          let captureResult = JSON.stringify({ meta }, null, indent).split('\n');
          captureResult.splice(-1, 0, indent + ',"data": ' + JSON.stringify(responseJson.data));
          captureResult = captureResult.join('\n');

          // Save snapshot
          const blob = new Blob(
            [captureResult],
            { type: 'application/json' }
          );

          const downloadUrl = URL.createObjectURL(blob);

          const a = document.createElement('a');
          a.href = downloadUrl;
          a.download = `${meta.snapshot.id}.json`;

          document.body.appendChild(a);
          a.click();
          a.remove();

          setTimeout(() => (URL.revokeObjectURL(downloadUrl)), 0);

          return {
            ok: true,
            async json() {
              return responseJson;
            }
          };
        } catch (error) {
          console.error(error);
          throw error;
        }
      }
    } else {
      switch (resource) {
        case '/api/v1/notifications/live' : {
          return {
            ok: false
          }
        }
        case '/api/v1/label/__name__/values': {
          return {
            ok: true,
            async json() {
              return {"status": "success", "data": []};
            },
          };
          break;
        };
        case '/api/v1/query?query=time%28%29': {
          return {
            ok: true,
            async json() {
              const now = Date.now() / 1000;
              return {
                "status": "success",
                "data": {"resultType": "scalar", "result": [now, String(now)]}
              };
            },
          };
        };
      }
    }

    if ((url.pathname === '/api/v1/query' || url.pathname === '/api/v1/query_range') && snapshot) {
      const url = new URL('/snapshots/' + snapshot + '.json', location.origin);
      const response = await fetch(url);
      const responseJson = await response.json();
      return {
        ok: true,
        async json() {
          const now = Date.now() / 1000;
          // update DOM
          // setTimeout is needed when page is loaded and the queries are read
          // from url params. In this case the query code is written to the editor
          // after the fetch().
          setTimeout(() => {
            let el = document.evaluate(`//*[text()="${query.slice(2)}"]`, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
            let $stackRoot = el.parentElement;
            while (!$stackRoot.classList.contains('mantine-Stack-root')) {
              $stackRoot = $stackRoot.parentElement;
            }
            let $groupRoot = $stackRoot.querySelector('.mantine-Group-root');
            let $tabsRoot = $stackRoot.querySelector('.mantine-Tabs-root');
            let groupRootEl2 = $tabsRoot.querySelector('.mantine-Tabs-panel .mantine-Group-root');
            if ($groupRoot.nextElementSibling.firstElementChild.tagName.toLowerCase() === 'pre') {
              $groupRoot.nextElementSibling.remove();
            }
            let $pre = $groupRoot
            .insertAdjacentElement('afterend', document.createElement('div'))
            .insertAdjacentElement('afterbegin', document.createElement('pre'));
            $pre.style.textWrap = 'auto';
            $pre.style.margin = '0';
            $pre.style.fontSize = 'smaller';
            $pre.textContent = responseJson.meta.snapshot.request.params.query;
            $pre.addEventListener('dblclick', (event) => {
              if (event.ctrlKey) {
                $groupRoot.style.display = 'inherit';              
              }
            });
            if (!showSnapshotControls) {
              $groupRoot.style.display = 'none';
              $tabsRoot.firstElementChild.style.display = 'none';
              groupRootEl2.style.display = 'none';
            }
          }, 0);
          return {
            status: "success",
            data: responseJson.data,
          };
        },
      };
    }
    return fetch(resource, options);
  }
}).call(null, globalThis.fetch);
