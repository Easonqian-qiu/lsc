(function() {
  'use strict';

  var currentPort = null;
  var popupContainer = null;
  var currentPopup = null;
  var currentText = '';

  // ===== 初始化 =====

  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('scroll', dismissPopup, { capture: true, passive: true });
  window.addEventListener('resize', dismissPopup);

  // ===== 选区处理 =====

  function onMouseUp(e) {
    setTimeout(function() {
      var target = e.target;

      // 不在编辑区域触发
      if (isEditableTarget(target)) return;

      // 不响应弹窗内部点击
      if (popupContainer && popupContainer.contains(target)) return;

      var text = getSelectionText();
      if (!text) {
        dismissPopup();
        return;
      }

      // 相同文本不重复请求
      if (currentText === text) return;

      dismissPopup();
      showPopup(text);
    }, 10);
  }

  // ===== 弹窗管理 =====

  function showPopup(text) {
    currentText = text;

    // 创建宿主容器
    popupContainer = document.createElement('div');
    popupContainer.style.cssText = 'all:initial;position:absolute;top:0;left:0;z-index:2147483647;';
    document.body.appendChild(popupContainer);

    // 创建 Shadow DOM
    var shadow = popupContainer.attachShadow({ mode: 'closed' });

    // 注入样式
    var style = document.createElement('style');
    style.textContent = getPopupCSS();
    shadow.appendChild(style);

    // 构建弹窗 DOM
    var popup = document.createElement('div');
    popup.className = 'popup';

    // 原文头部
    var headerOriginal = document.createElement('div');
    headerOriginal.className = 'popup-header';
    var labelOriginal = document.createElement('span');
    labelOriginal.className = 'popup-label';
    labelOriginal.textContent = '原文';
    var actions = document.createElement('div');
    actions.className = 'popup-actions';

    var copyBtn = document.createElement('button');
    copyBtn.className = 'popup-btn';
    copyBtn.textContent = '📋';
    copyBtn.title = '复制译文';
    copyBtn.addEventListener('click', copyTranslation);

    var closeBtn = document.createElement('button');
    closeBtn.className = 'popup-btn';
    closeBtn.textContent = '✕';
    closeBtn.title = '关闭';
    closeBtn.addEventListener('click', dismissPopup);

    actions.appendChild(copyBtn);
    actions.appendChild(closeBtn);
    headerOriginal.appendChild(labelOriginal);
    headerOriginal.appendChild(actions);

    // 原文内容
    var originalText = document.createElement('div');
    originalText.className = 'original-text';
    originalText.textContent = text;

    // 译文头部
    var headerTranslation = document.createElement('div');
    headerTranslation.className = 'popup-header';
    headerTranslation.style.marginTop = '4px';
    var labelTranslation = document.createElement('span');
    labelTranslation.className = 'popup-label';
    labelTranslation.textContent = '译文';
    var badge = document.createElement('span');
    badge.className = 'model-badge';
    badge.textContent = 'DeepSeek-V3';
    headerTranslation.appendChild(labelTranslation);
    headerTranslation.appendChild(badge);

    // 译文内容
    var translationText = document.createElement('div');
    translationText.className = 'translation-text';

    // 加载动画
    var loadingDots = document.createElement('div');
    loadingDots.className = 'loading-dots';
    for (var i = 0; i < 3; i++) {
      var dot = document.createElement('div');
      dot.className = 'dot';
      loadingDots.appendChild(dot);
    }

    popup.appendChild(headerOriginal);
    popup.appendChild(originalText);
    popup.appendChild(headerTranslation);
    popup.appendChild(translationText);
    popup.appendChild(loadingDots);

    shadow.appendChild(popup);
    currentPopup = popup;

    // 计算位置
    requestAnimationFrame(function() {
      if (!popupContainer) return;
      try {
        var selection = window.getSelection();
        if (!selection || !selection.rangeCount) {
          dismissPopup();
          return;
        }
        var selectionRect = selection.getRangeAt(0).getBoundingClientRect();
        var popupWidth = Math.min(360, Math.max(200, selectionRect.width + 40));
        var popupHeight = popup.offsetHeight || 200;
        var pos = getPopupPosition(selectionRect, popupWidth, popupHeight);

        popupContainer.style.left = pos.left + 'px';
        popupContainer.style.top = pos.top + 'px';
        popup.style.width = popupWidth + 'px';
      } catch (e) {
        dismissPopup();
      }
    });

    // 点击弹窗外关闭
    setTimeout(function() {
      document.addEventListener('mousedown', onOutsideClick, { once: true });
    }, 0);

    // 开始翻译
    startTranslation(text, translationText, loadingDots);
  }

  function dismissPopup() {
    if (currentPort) {
      currentPort.disconnect();
      currentPort = null;
    }
    if (popupContainer) {
      popupContainer.remove();
      popupContainer = null;
    }
    currentPopup = null;
    currentText = '';
  }

  function onOutsideClick(e) {
    if (popupContainer && !popupContainer.contains(e.target)) {
      dismissPopup();
    }
  }

  function copyTranslation() {
    if (!currentPopup) return;
    var translationEl = currentPopup.querySelector('.translation-text');
    if (translationEl) {
      navigator.clipboard.writeText(translationEl.textContent).catch(function() {});
    }
  }

  // ===== 翻译通信 =====

  function startTranslation(text, translationEl, loadingDots) {
    var buffer = '';

    currentPort = chrome.runtime.connect({ name: 'translate' });

    currentPort.onMessage.addListener(function(msg) {
      if (msg.type === 'chunk') {
        buffer += msg.content;
        translationEl.textContent = buffer;
      } else if (msg.type === 'done') {
        if (loadingDots) loadingDots.remove();
      } else if (msg.type === 'error') {
        translationEl.textContent = msg.message;
        translationEl.classList.add('error');

        // 未配置 Key: 添加打开设置的链接
        if (msg.action === 'noKey') {
          var link = document.createElement('span');
          link.className = 'settings-link';
          link.textContent = ' 打开设置';
          link.addEventListener('click', function() {
            chrome.runtime.sendMessage({ type: 'openSettings' });
          });
          translationEl.appendChild(link);
        }

        if (loadingDots) loadingDots.remove();
      }
    });

    currentPort.onDisconnect.addListener(function() {
      currentPort = null;
    });

    currentPort.postMessage({ type: 'translate', text: text });
  }

  // ===== 内联样式 =====

  function getPopupCSS() {
    return ':host{all:initial}' +
      '.popup{position:absolute;z-index:2147483647;max-width:360px;min-width:200px;background:#1e1e2e;border:1px solid #45475a;border-radius:10px;padding:16px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 8px 32px rgba(0,0,0,0.35);animation:popupIn 0.2s ease-out}' +
      '@keyframes popupIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}' +
      '.popup-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}' +
      '.popup-label{font-size:10px;color:#6c7086;text-transform:uppercase;letter-spacing:1px}' +
      '.popup-actions{display:flex;gap:8px}' +
      '.popup-btn{background:none;border:none;color:#6c7086;cursor:pointer;font-size:14px;padding:2px;line-height:1}' +
      '.popup-btn:hover{color:#cdd6f4}' +
      '.original-text{color:#cdd6f4;font-size:13px;line-height:1.4;padding:8px;background:rgba(205,214,244,0.05);border-radius:6px;margin-bottom:12px;word-break:break-word}' +
      '.model-badge{font-size:9px;color:#a6e3a1;background:rgba(166,227,161,0.1);padding:2px 6px;border-radius:4px;margin-left:auto}' +
      '.translation-text{color:#f5c2e7;font-size:15px;line-height:1.5;padding:8px;background:rgba(245,194,231,0.05);border-radius:6px;min-height:24px;word-break:break-word}' +
      '.translation-text.error{color:#f38ba8}' +
      '.loading-dots{display:flex;justify-content:center;gap:4px;margin-top:8px}' +
      '.dot{width:6px;height:6px;background:#585b70;border-radius:50%;animation:dotPulse 0.65s ease-in-out infinite}' +
      '.dot:nth-child(2){animation-delay:0.15s}' +
      '.dot:nth-child(3){animation-delay:0.3s}' +
      '@keyframes dotPulse{0%,100%{opacity:0.3}50%{opacity:1}}' +
      '.settings-link{color:#89b4fa;cursor:pointer;text-decoration:underline}';
  }
})();
