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
  // A field of a form may bear the name of one of the form's own properties, so
  // these are asked for past it.
  const attribute = (element, name) => Element.prototype.getAttribute.call(element, name) ?? '';
  const elementsOf = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'elements').get;
  const withoutQuery = (address) => {
    try {
      const { origin, pathname } = new URL(address || location.href, document.baseURI);
      return origin + pathname;
    } catch {
      return address;
    }
  };
  const ASKS_WHO = /user|login|e-?mail|kullan[ıi]c/i;
  // The fields of a form to sign in with; one for a new password, a code or a
  // card is none.
  const loginOf = (element) => {
    if (!(element instanceof HTMLInputElement)) return null;
    const { form } = element;
    const root = element.getRootNode();
    const inputs = [...root.querySelectorAll('input')].filter((one) => one.form === form);
    const uses = (one) => attribute(one, 'autocomplete').toLowerCase().split(/\s+/);
    const isOther = (one) =>
      uses(one).some((use) => /^(cc-|new-password$|one-time-code$)/.test(use));
    const fields = inputs.filter(
      (one) => FIELDS.has(typeOf(one)) && isShown(one) && !one.disabled && !one.readOnly,
    );
    const passwords = fields.filter(isHidden);
    if (passwords.length > 1 || fields.some(isOther)) return null;
    const [password = null] = passwords;
    const isName = (one) => !isHidden(one) && ['text', 'email', 'tel'].includes(typeOf(one));
    const names = fields.filter(isName);
    const says = (one) =>
      ['type', 'name', 'id', 'autocomplete'].map((it) => attribute(one, it)).join(' ');
    const username =
      (password
        ? names.filter((one) => fields.indexOf(one) < fields.indexOf(password)).at(-1)
        : names.length === 1 && names.find((one) => ASKS_WHO.test(says(one)))) || null;
    if (element !== username && element !== password) return null;
    const senders = form
      ? [...elementsOf.call(form), ...inputs].filter((one) => one.hasAttribute('formaction'))
      : [];
    const addresses = form
      ? [attribute(form, 'action'), ...senders.map((one) => attribute(one, 'formaction'))]
      : [];
    return {
      username,
      password,
      told: {
        page: withoutQuery(location.href),
        sends_to: [...new Set(addresses.map(withoutQuery))],
        has_username: username !== null,
        has_password: password !== null,
      },
    };
  };
  const isSameForm = (one, other) =>
    one.page === other.page &&
    one.has_username === other.has_username &&
    one.has_password === other.has_password &&
    one.sends_to.length === other.sends_to.length &&
    one.sends_to.every((address, at) => address === other.sends_to[at]);
  // Everything that shows one of `hidden`, as small as it can be told apart.
  const showing = (hidden) => {
    const bare = (text) => (text ?? '').replace(/\s+/g, '').toLowerCase();
    const wanted = hidden.map(bare).filter((one) => one !== '');
    const holds = (text) => {
      const said = bare(text);
      return wanted.some((one) => said.includes(one));
    };
    const found = [];
    const search = (root) => {
      const inside = [...root.children].filter((one) => holds(one.textContent));
      const own = [...root.childNodes].filter((one) => one.nodeType === Node.TEXT_NODE);
      if (inside.length === 0 || holds(own.map((one) => one.data).join(''))) found.push(root);
      inside.forEach(search);
    };
    const enter = (root) => {
      const [top] = [root.body ?? root].filter((one) => holds(one.textContent));
      if (top) search(top);
      for (const one of root.querySelectorAll('*')) {
        const isFrame = one.matches('iframe,frame,object,embed');
        if (isFrame || holds(one.value) || holds(attribute(one, 'placeholder'))) found.push(one);
        if (one.shadowRoot) enter(one.shadowRoot);
      }
    };
    enter(document);
    // The text of a shadow root is that of no element.
    return found.map((one) => one.host ?? one);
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
      login: kind === 'field' ? (loginOf(element)?.told ?? null) : null,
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
    fill: ({ mark, form, username, password }) => {
      const element = marked(mark);
      const login = element && loginOf(element);
      if (!login || !isSameForm(login.told, form)) return 'the form has changed. Look again';
      const pairs = [[login.username, username], [login.password, password]].filter(
        ([field, value]) => field !== null && value !== null,
      );
      // All of them before the page hears of any: it could change the form.
      for (const [field, value] of pairs) field.value = value;
      for (const [field] of pairs) {
        field.focus();
        tell(field, 'input');
        tell(field, 'change');
      }
      return '';
    },
    cover: ({ hidden }) => {
      world.covered ??= new Map();
      for (const element of showing(hidden)) {
        if (!world.covered.has(element)) {
          world.covered.set(element, element.getAttribute('style'));
        }
        for (const [name, value] of [['transition', 'none'], ['animation', 'none'], ['opacity', '0']]) {
          element.style.setProperty(name, value, 'important');
        }
      }
      return '';
    },
    uncover: () => {
      for (const [element, style] of world.covered ?? []) {
        if (style === null) element.removeAttribute('style');
        else element.setAttribute('style', style);
      }
      world.covered = undefined;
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
