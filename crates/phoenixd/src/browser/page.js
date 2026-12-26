// Runs in a world of its own beside the page: the page's scripts neither see
// it nor change what it calls. `things` are what the last reading marked.
((asked) => {
  const world = globalThis;
  const WANTED =
    'a[href],button,input:not([type=hidden]),textarea,select,summary,[contenteditable=""],' +
    '[contenteditable=true],[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],' +
    '[role=menuitem],[role=option],[role=switch],[role=combobox],[role=textbox]';
  const FIELDS = new Set([
    'text', 'search', 'email', 'tel', 'url', 'number', 'password', 'date', 'time', 'month',
    'week', 'datetime-local', 'color', 'range',
  ]);

  const words = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
  const isShown = (element) => {
    if (element.getClientRects().length === 0) return false;
    const { visibility } = getComputedStyle(element);
    return visibility !== 'hidden' && visibility !== 'collapse';
  };
  const typeOf = (element) =>
    element instanceof HTMLInputElement ? element.type.toLowerCase() : '';
  const isHidden = (element) =>
    typeOf(element) === 'password' ||
    !['', 'none'].includes(getComputedStyle(element).webkitTextSecurity ?? '');
  const kindOf = (element) => {
    if (element instanceof HTMLSelectElement) return 'list';
    if (element instanceof HTMLTextAreaElement || element.isContentEditable) return 'field';
    const type = typeOf(element);
    if (FIELDS.has(type)) return 'field';
    if (type === 'checkbox' || type === 'radio') return 'box';
    if (element instanceof HTMLAnchorElement) return 'link';
    const role = element.getAttribute('role');
    if (role === 'textbox' || role === 'combobox') return 'field';
    return role === 'link' ? 'link' : 'button';
  };
  const nameOf = (element) => {
    const by = (element.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/)
      .map((id) => (id ? element.getRootNode().getElementById?.(id)?.textContent : ''))
      .join(' ');
    const labels = [...(element.labels ?? [])].map((label) => label.innerText).join(' ');
    const isButton = ['submit', 'button', 'reset'].includes(typeOf(element));
    const inside = kindOf(element) === 'field' ? '' : element.innerText;
    const picture = element.querySelector?.('img[alt],svg[aria-label]');
    const names = [
      element.getAttribute('aria-label'), by, labels, isButton ? element.value : '', inside,
      picture?.getAttribute('alt') ?? picture?.getAttribute('aria-label'),
      element.getAttribute('placeholder'), element.getAttribute('title'),
      element.getAttribute('name'),
    ];
    return names.map(words).find((name) => name !== '') ?? '';
  };
  const describe = (element) => {
    const kind = kindOf(element);
    const role = element.getAttribute('role') ?? '';
    const form = element.form ?? null;
    const isSubmit =
      (element instanceof HTMLButtonElement && element.type === 'submit') ||
      ['submit', 'image'].includes(typeOf(element));
    const looksFor = (it) =>
      typeOf(it) === 'search' || it.getAttribute('role') === 'searchbox' ||
      it.closest('[role=search],search') !== null;
    const isGet = form !== null && form.method === 'get';
    return {
      kind,
      name: nameOf(element),
      purpose:
        kind === 'field'
          ? words(
              ['type', 'name', 'id', 'autocomplete', 'placeholder']
                .map((one) => element.getAttribute(one) ?? '')
                .join(' '),
            )
          : '',
      is_hidden: kind === 'field' && isHidden(element),
      sends: isSubmit && form !== null,
      searches:
        looksFor(element) || role === 'searchbox' ||
        (isGet && [...form.elements].some((one) => looksFor(one))),
    };
  };
  const everything = (root, found) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.matches(WANTED) && isShown(element)) found.push(element);
      if (element.shadowRoot) everything(element.shadowRoot, found);
    }
    return found;
  };
  const marked = (mark) => {
    const element = world.things?.[mark - 1];
    return element?.isConnected && isShown(element) ? element : null;
  };
  const tell = (element, type) =>
    element.dispatchEvent(new Event(type, { bubbles: true, composed: true }));

  const does = {
    state: () => [document.readyState, document.body?.innerText.length ?? 0].join(' '),
    read: () => {
      world.things = everything(document, []).slice(0, 400);
      return {
        address: location.href,
        title: words(document.title),
        text: (document.body?.innerText ?? '').replace(/\n{3,}/g, '\n\n').slice(0, 60000),
        things: world.things.map(describe),
      };
    },
    thing: ({ mark }) => {
      const element = marked(mark);
      return element && describe(element);
    },
    click: ({ mark }) => {
      const element = marked(mark);
      if (!element) return 'it is gone';
      // A new window would be one nobody drives.
      element.closest('a[target],area[target]')?.setAttribute('target', '_self');
      element.form?.removeAttribute('target');
      element.scrollIntoView({ block: 'center' });
      element.focus?.();
      element.click();
      return '';
    },
    write: ({ mark, text }) => {
      const element = marked(mark);
      if (!element) return 'it is gone';
      if (isHidden(element)) return 'it hides what is typed';
      if (element.disabled || element.readOnly) return 'nothing can be written there';
      element.scrollIntoView({ block: 'center' });
      element.focus();
      if (element instanceof HTMLSelectElement) {
        const wanted = words(text).toLowerCase();
        const option = [...element.options].find(
          (one) => words(one.label).toLowerCase() === wanted || one.value === text,
        );
        if (!option) {
          const choices = [...element.options].slice(0, 40).map((one) => words(one.label));
          return `it has no such choice; it has: ${choices.join(', ')}`;
        }
        element.value = option.value;
      } else if (element.isContentEditable) {
        getSelection().selectAllChildren(element);
        document.execCommand('insertText', false, text);
        return '';
      } else if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        if (kindOf(element) !== 'field') return 'it is no field';
        element.value = text;
      } else {
        return 'it is no field';
      }
      tell(element, 'input');
      tell(element, 'change');
      return '';
    },
    holds_keys: ({ mark }) => {
      const element = marked(mark);
      return element !== null && element.getRootNode().activeElement === element;
    },
    scroll: ({ screens }) => {
      scrollBy({ top: screens * innerHeight * 0.9, behavior: 'instant' });
      return '';
    },
  };
  return does[asked.what](asked);
})
