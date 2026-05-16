(function() {
  'use strict';

  var apiKeyInput = document.getElementById('apiKey');
  var saveBtn = document.getElementById('saveBtn');
  var statusEl = document.getElementById('status');

  // 加载已保存的 Key
  chrome.storage.local.get('apiKey', function(result) {
    if (result.apiKey) {
      apiKeyInput.value = result.apiKey;
    }
  });

  // 保存
  saveBtn.addEventListener('click', function() {
    var key = apiKeyInput.value.trim();

    if (!key) {
      showStatus('请输入 API Key', 'error');
      return;
    }

    if (!key.startsWith('sk-')) {
      showStatus('API Key 格式不正确，应以 sk- 开头', 'error');
      return;
    }

    chrome.storage.local.set({ apiKey: key }, function() {
      showStatus('API Key 已保存', 'success');
    });
  });

  // 回车保存
  apiKeyInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      saveBtn.click();
    }
  });

  function showStatus(message, type) {
    statusEl.textContent = message;
    statusEl.className = 'status ' + type;
    if (type === 'success') {
      setTimeout(function() {
        statusEl.className = 'status';
      }, 3000);
    }
  }
})();
