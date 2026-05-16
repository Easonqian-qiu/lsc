/**
 * 获取当前选中的有效文本
 * @returns {string|null} 有效文本或 null
 */
function getSelectionText() {
  var selection = window.getSelection();
  if (!selection || selection.isCollapsed) return null;

  var text = selection.toString().trim();
  if (!text) return null;

  // 必须包含英文字母
  if (!/[a-zA-Z]/.test(text)) return null;

  // 长度限制：2 ~ 2000 字符
  if (text.length < 2) return null;
  if (text.length > 2000) return null;

  return text;
}

/**
 * 检查目标元素是否可编辑
 * @param {Element} target
 * @returns {boolean}
 */
function isEditableTarget(target) {
  if (!target) return false;
  var tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

/**
 * 计算弹窗的绝对定位坐标
 * @param {DOMRect} selectionRect - 选区的 bounding rect
 * @param {number} popupWidth - 弹窗宽度
 * @param {number} popupHeight - 弹窗预估高度
 * @returns {{ left: number, top: number, showAbove: boolean }}
 */
function getPopupPosition(selectionRect, popupWidth, popupHeight) {
  var viewportWidth = window.innerWidth;
  var viewportHeight = window.innerHeight;
  var scrollX = window.scrollX;
  var scrollY = window.scrollY;

  // 水平居中于选区，约束在视口内
  var left = selectionRect.left + selectionRect.width / 2 - popupWidth / 2;
  left = Math.max(12, Math.min(left, viewportWidth - popupWidth - 12));

  // 垂直方向：优先在选区下方，空间不足时翻转到上方
  var gap = 8;
  var top = selectionRect.bottom + gap;
  var showAbove = false;

  if (top + popupHeight > viewportHeight && selectionRect.top - popupHeight - gap > 0) {
    top = selectionRect.top - popupHeight - gap;
    showAbove = true;
  }

  return {
    left: left + scrollX,
    top: top + scrollY,
    showAbove: showAbove
  };
}
