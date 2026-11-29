/* GSD Docs Pro: ribbon wiring. Adds the References, Mailings, Draw and Developer tabs, and extends Home, Insert, Layout,
   Review and View, so every Docs Pro feature can be reached from the ribbon as well as from the Plus menu and the
   command palette. Buttons call features by name, so this file holds no feature logic of its own. */
(function () {
  'use strict';
  const DP = K.dp, UI = K.ui;
  const A = DP.rb; if (!A || !K.ribbon || !K.ribbon.defs.docs) return;
  const { b, L, m, stack, grp } = A;
  const R = (DP.ribbon = {});

  /* run a feature registered with DP.feature, by its label (string = exact start, RegExp = match) */
  R.find = (want) => { const app = K.edPlus && K.edPlus.apps && K.edPlus.apps.docs; if (!app) return null; return app.F.find((f) => (want instanceof RegExp ? want.test(f.label) : f.label === want || f.label.indexOf(want) === 0)); };
  R.run = (want) => () => { const f = R.find(want); if (!f) return UI.toast('Not available: ' + want); const app = K.edPlus.apps.docs; return Promise.resolve().then(() => f.run(app.ctx ? app.ctx() : undefined)).catch((e) => { console.error(e); UI.toast(String(e && e.message || e), { error: true }); }); };
  R.missing = () => R.labels().filter((l) => !R.find(l));
  const used = [];
  const F = (want) => { used.push(want); return R.run(want); };
  R.labels = () => used.slice();
  const need = (fn) => () => (DP.doc() ? fn() : UI.toast('Open a document first'));
  const TC = () => DP.tc, CM = () => DP.cm;
  const mi = (label, want, icon) => ({ label, icon, run: F(want) });

  /* ---------------- Home: dictate, styles pane ---------------- */
  DP.extendTab('home', () => [
    grp('Voice', L('Dictate', '🎙', F('Dictate')), L('Read aloud', '🔊', F('Read aloud'))),
    grp('Assistant', L('Assistant', '✦', F('Assistant (on-device AI)'))),
  ]);

  /* ---------------- Insert ---------------- */
  DP.extendTab('insert', () => [
    grp('Objects',
      L('Text box', '▭', F('Text box (placed anywhere)')),
      m('Shapes', '◆', () => [mi('Shapes…', 'Shapes'), mi('Drawing canvas', 'Drawing canvas'), mi('Icons…', 'Icons')], { lg: true, ico: '◆' }),
      L('SmartArt', '⧉', F('SmartArt')), L('Chart', 'chart', F('Chart')),
      m('Media', '🎞', () => [mi('Screenshot…', 'Screenshot'), mi('Video or audio from a file…', 'Video or audio from a file'), mi('3D model…', '3D model'), mi('Online pictures', 'Online pictures')], { lg: true, ico: '🎞' }),
      m('Object', '📎', () => [mi('Embed a file…', 'Embed a file'), mi('Linked Sheet range…', 'Linked Sheet range'), mi('Update all links', 'Update all links')], { lg: true, ico: '📎' })),
    grp('Symbols',
      L('Equation', '∑', F('Insert equation')),
      stack(b('Convert $…$ LaTeX', 'TeX', F('Convert all $'), { text: 'LaTeX to equations' }), b('Ink equation', '✍', F('Ink equation'), { text: 'Ink equation' }))),
    grp('Fields',
      L('Field', '{ }', F('Insert field')),
      m('Header & footer', '▤', () => [mi('Edit header', 'Edit header'), mi('Edit footer', 'Edit footer'), '-', mi('Page numbers: bottom centre', 'Page numbers: bottom centre'), mi('Page numbers: bottom right', 'Page numbers: bottom right'), mi('Page numbers: top right', 'Page numbers: top right'), mi('Page X of Y', 'Page numbers: “Page X of Y”'), mi('Page number format…', 'Page number format'), '-', mi('Remove headers and footers', 'Remove headers and footers')], { lg: true, ico: '▤' })),
  ]);

  /* ---------------- Layout ---------------- */
  DP.extendTab('layout', () => [
    grp('Pages',
      L('Page setup', '📄', F('Page setup (this section)')),
      m('Breaks', '⤓', () => [mi('Section break (next page)', 'Insert section break (next page)'), mi('Section break (continuous)', 'Insert section break (continuous)')], { lg: true, ico: '⤓' })),
    grp('Arrange',
      L('Wrap text', '⫶', F('Wrap text around the selected object')),
      stack(b('Link text boxes', '⛓', F('Link text boxes'), { text: 'Link text boxes' }), b('Break link', '✂', F('Break the text box link'), { text: 'Break link' }))),
    grp('Picture', m('Picture tools', '🖼', () => [mi('Crop…', 'Crop the selected picture'), mi('Remove background…', 'Remove picture background'), mi('Compress pictures…', 'Compress pictures'), mi('Reset picture', 'Reset picture')], { lg: true, ico: '🖼' })),
    grp('Font', L('Advanced font', 'Ꞙ', F('Font: advanced')), stack(b('Embedded fonts', '🅰', F('Embedded fonts'), { text: 'Embedded fonts' }), b('Embed a font file', '＋', F('Embed a font file'), { text: 'Embed a font file' }))),
    grp('Print', L('Print', 'print', F('Print…')), L('Booklet', '📖', F('Print as a booklet'))),
  ]);

  /* ---------------- References ---------------- */
  DP.tab({
    id: 'refs', label: 'References', groups: () => [
      grp('Table of contents', L('Table of contents', '☰', F('Table of contents: levels 1-3')), stack(b('Update table', '↻', F('Update the table of contents'), { text: 'Update table' }), b('Remove', '✖', F('Remove the table of contents'), { text: 'Remove' }))),
      grp('Footnotes',
        L('Insert footnote', '¹', F('Insert a footnote')),
        L('Insert endnote', 'ⁱ', F('Insert an endnote')), stack(b('Next footnote', '↓', F('List the footnotes and endnotes'), { text: 'List notes' }), b('Convert', '⇄', F('Convert footnotes to endnotes'), { text: 'To endnotes' }))),
      grp('Citations & bibliography',
        L('Insert citation', '❝', F('Insert citation')), L('Manage sources', '📚', F('Manage sources')),
        stack(b('Style', 'Aa', F('Citation style'), { text: 'Style…' }),
          b('Bibliography', '☰', F('Insert bibliography'), { text: 'Bibliography' }),
          b('Update', '↻', F('Update citations and bibliography'), { text: 'Update' })),
        m('More', '⋯', () => [mi('Bibliography with all sources', 'Insert bibliography: all sources'), mi('Import sources…', 'Import sources'), mi('Add sources from the Citations app', 'Add sources from the Citations app'), mi('Export sources…', 'Export sources'), '-', mi('Convert citations to static text', 'Convert citations to static text')], { lg: true, ico: '⋯' })),
      grp('Table of authorities',
        L('Mark citation', '⚖', F('Mark citation (table of authorities)')),
        stack(b('Insert table', '☰', F('Insert table of authorities'), { text: 'Insert table' }), b('Update table', '↻', F('Update table of authorities'), { text: 'Update table' }))),
      grp('Master document',
        L('Create subdocument', '⊞', F('Master document: create subdocument')),
        stack(b('Insert subdocument', '＋', F('Master document: insert subdocument'), { text: 'Insert' }), b('Expand all', '⤢', F('Master document: expand all'), { text: 'Expand' }), b('Collapse all', '⤡', F('Master document: collapse all'), { text: 'Collapse' }))),
      grp('Equations', L('Renumber', '#', F('Renumber equations'))),
    ]
  }, 'review');

  /* ---------------- Mailings ---------------- */
  DP.tab({
    id: 'mail', label: 'Mailings', groups: () => [
      grp('Create', L('Envelopes', '✉', F('Envelopes')), L('Labels', '🏷', F('Labels'))),
      grp('Start mail merge', L('Mail merge', '⇶', F('Mailings pane')), L('Select recipients', '👥', F('Select recipients')), L('Edit list', '✎', F('Edit recipient list'))),
      grp('Write & insert fields', L('Address block', '▤', F('Insert address block')), L('Greeting line', '👋', F('Insert greeting line')), L('Merge field', '«»', F('Insert merge field'))),
      grp('Preview', L('Preview results', '👁', F('Preview results'))),
      grp('Finish', L('Finish & merge', '✔', F('Finish and merge'))),
    ]
  }, 'review');

  /* ---------------- Review ---------------- */
  const markup = (v, label) => b(label, '', need(() => TC().setView(v)), { text: label, on: () => !!DP.tc && TC().view() === v });
  DP.extendTab('review', () => [
    grp('Language', L('Spelling & grammar', 'ABC', F('Spelling and grammar')), stack(b('Thesaurus', '📖', F('Thesaurus and definition'), { text: 'Thesaurus' }), b('Translate', '文', F('Translate'), { text: 'Translate' }), b('Accessibility', '♿', F('Check accessibility'), { text: 'Accessibility' })),
      m('Proofing', '⚙', () => [mi('Proofing options…', 'Proofing options'), mi('Custom dictionary…', 'Custom dictionary'), mi('AutoCorrect options…', 'AutoCorrect options'), mi('Hide spelling marks in this document', 'Hide spelling and grammar marks')], { lg: true, ico: '⚙' })),
    grp('Comments',
      L('New comment', '💬', need(() => CM().add())),
      stack(b('Comments pane', '☰', need(() => CM().pane()), { text: 'Show comments' }), b('Resolve all', '✔', need(() => CM().resolveAll()), { text: 'Resolve all' }), b('Delete all', '🗑', need(() => CM().deleteAll()), { text: 'Delete all' }))),
    grp('Tracking',
      L('Track changes', '✎', need(() => TC().setOn(!TC().on())), { on: () => !!DP.tc && !!DP.doc() && TC().on() }),
      stack(markup('simple', 'Simple markup'), markup('all', 'All markup'), markup('none', 'No markup'), markup('orig', 'Original')),
      L('Reviewing pane', '▥', need(() => TC().pane()))),
    grp('Changes',
      L('Accept', '✔', need(() => TC().one(true, true))), L('Reject', '✖', need(() => TC().one(false, true))),
      stack(b('Previous', '↑', need(() => TC().move(-1)), { text: 'Previous' }), b('Next', '↓', need(() => TC().move(1)), { text: 'Next' })),
      m('All', '⋯', () => [{ label: 'Accept all changes', run: need(() => TC().resolveAll(true)) }, { label: 'Reject all changes', run: need(() => TC().resolveAll(false)) }, '-', { label: 'Lock tracking (password)…', run: need(() => TC().lock()) }], { lg: true, ico: '⋯' })),
    grp('Compare', L('Compare', '⇄', need(() => DP.compareUI())), L('Combine', '⇉', need(() => DP.combineUI()))),
    grp('Share',
      m('Review cycle', '↹', () => [{ label: 'Send for review…', run: need(() => DP.share.sendForReview()) }, { label: 'Open a review copy…', run: () => DP.share.openReview() }, { label: 'Return my review…', run: need(() => DP.share.returnReview()) }, { label: 'Merge a returned review…', run: need(() => DP.share.mergeReview()) }, '-', { label: 'Share a copy…', run: need(() => DP.share.shareCopy()) }], { lg: true, ico: '↹' }),
      m('Co-author', '👥', () => (DP.co.active() ? [{ label: 'Leave the session', run: () => DP.co.leave() }] : [{ label: 'Start a session (host)…', run: need(() => DP.co.host()) }, { label: 'Join a session…', run: () => DP.co.join() }]), { lg: true, ico: '👥' })),
    grp('Protect',
      L('Restrict editing', '🛡', need(() => (DP.rx.state() ? DP.rx.stop() : DP.rx.start())), { on: () => !!DP.doc() && !!DP.rx.state() }),
      stack(b('Encrypt', '🔒', need(() => DP.enc.set()), { text: 'Encrypt with password' }), b('Remove encryption', '🔓', need(() => DP.enc.remove()), { text: 'Remove password' }), b('Mark as final', '🏁', need(() => DP.rx.markFinal()), { text: 'Mark as final' })),
      m('Signatures', '✒', () => [{ label: 'Sign this document…', run: need(() => DP.sig.sign()) }, { label: 'Add a signature line…', run: need(() => DP.sig.addLine()) }, { label: 'Signatures pane', run: need(() => DP.sig.pane()) }], { lg: true, ico: '✒' })),
  ]);

  /* ---------------- View ---------------- */
  DP.extendTab('view', () => [
    grp('Document views', L('Print Layout', '📄', F('Print Layout')), L('Web Layout', '🌐', F('Web Layout')), L('Draft', '≡', F('Draft view'))),
    grp('Window', L('Split', '⬓', F('Split window')), L('Side by side', '◫', F('View side by side'))),
    grp('Immersive', L('Immersive Reader', '📘', F('Immersive Reader'))),
  ], true);

  /* ---------------- Draw ---------------- */
  DP.tab({
    id: 'draw', label: 'Draw', groups: () => [
      grp('Ink', L('Draw with ink', '✍', F('Draw with ink')), L('Drawing canvas', '▢', F('Drawing canvas'))),
      grp('Convert', L('Ink to math', '∑', F('Ink equation'))),
      grp('Shapes', L('Shapes', '◆', F('Shapes')), L('Icons', '★', F('Icons'))),
    ]
  }, 'layout');

  /* ---------------- Developer ---------------- */
  DP.tab({
    id: 'dev', label: 'Developer', groups: () => [
      grp('Code', L('Macros', '▶', F('Macros (Alt+F8)')), L('Record macro', '⏺', F('Record macro')), L('New macro', '＋', F('New macro'))),
      grp('Add-ins', L('Add-ins', '🧩', F('Add-ins'))),
      grp('Controls',
        m('Content controls', '☐', () => [mi('Plain text', 'Content control: plain text'), mi('Rich text', 'Content control: rich text'), mi('Check box', 'Content control: check box'), mi('Combo box', 'Content control: combo box'), mi('Drop-down list', 'Content control: drop-down list'), mi('Date picker', 'Content control: date picker'), mi('Picture', 'Content control: picture'), mi('Repeating section', 'Content control: repeating section'), '-', mi('Legacy text field', 'Legacy form text field'), mi('Legacy check box', 'Legacy form check box'), mi('Legacy drop-down…', 'Legacy form drop-down')], { lg: true, ico: '☐' }),
        stack(b('Design mode', '📐', F('Design mode'), { text: 'Design mode' }), b('Properties', '⚙', F('Content control properties'), { text: 'Properties' }))),
      grp('Fields', stack(b('Update fields', '↻', F('Update all fields'), { text: 'Update all' }), b('Field codes', '{ }', F('Show field codes'), { text: 'Show codes' }), b('Lock', '🔒', F('Lock field'), { text: 'Lock field' }))),
      grp('Protect', L('Forms only', '🛡', F('Restrict editing to filling in forms'))),
      grp('Data', stack(b('Export form data', '⤓', F('Export form data'), { text: 'Export data' }), b('Fill from data', '⤒', F('Fill form from data file'), { text: 'Fill from file' }))),
    ]
  }, 'view');

  /* ---------------- File menu: new export formats ---------------- */
  const def = K.ribbon.defs.docs; const oldFile = def.file;
  def.file = () => {
    const items = oldFile().filter((x) => !(x && x.label && /^Export as (Word|PDF)\b/.test(x.label)));
    const extra = [mi('Export as Word (.docx)', 'Export as Word (.docx)', 'download'), mi('Export as PDF (any font)…', 'Export as PDF (any font)', 'download'), mi('Export as OpenDocument (.odt)', 'Export as OpenDocument', 'download'), mi('Export as XPS', 'Export as XPS', 'download')];
    const at = items.findIndex((x) => x && x.label && /Export as HTML/.test(x.label));
    items.splice(at >= 0 ? at : items.length, 0, ...extra);
    return items;
  };
})();
