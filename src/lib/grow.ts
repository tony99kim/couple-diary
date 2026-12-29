/** 글을 따라 길어지는 입력칸(field-sizing-content)을 아직 모르는 브라우저(예전 아이폰)에서 높이를 대신 맞춰요 */
export function grow(el: HTMLTextAreaElement | null) {
  if (!el || CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
}
