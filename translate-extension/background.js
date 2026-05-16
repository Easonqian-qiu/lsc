importScripts('lib/translator.js');

chrome.runtime.onConnect.addListener(function(port) {
  if (port.name !== 'translate') return;

  var aborted = false;
  var abortController = null;

  port.onMessage.addListener(function(msg) {
    if (msg.type !== 'translate') return;

    if (abortController) {
      abortController.abort();
    }
    abortController = new AbortController();

    chrome.storage.local.get('apiKey', function(result) {
      var apiKey = result.apiKey;

      if (!apiKey) {
        port.postMessage({
          type: 'error',
          message: '请先配置 API Key',
          action: 'noKey'
        });
        return;
      }

      translateStream(msg.text, apiKey, {
        signal: abortController.signal,
        onChunk: function(content) {
          if (!aborted) {
            port.postMessage({ type: 'chunk', content: content });
          }
        },
        onDone: function() {
          if (!aborted) {
            port.postMessage({ type: 'done' });
          }
        },
        onError: function(message) {
          if (!aborted) {
            port.postMessage({ type: 'error', message: message });
          }
        }
      });
    });
  });

  port.onDisconnect.addListener(function() {
    aborted = true;
    if (abortController) {
      abortController.abort();
    }
  });
});

// 处理打开设置页面的请求
chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
  if (msg.type === 'openSettings') {
    chrome.runtime.openOptionsPage();
  }
});
