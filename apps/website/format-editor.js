import { Schema } from 'prosemirror-model'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { keymap } from 'prosemirror-keymap'
import { baseKeymap, setBlockType, toggleMark } from 'prosemirror-commands'
import { history, undo, redo } from 'prosemirror-history'

const tags = ['p', 'h2', 'h3', 'blockquote']
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    ...Object.fromEntries(
      tags.map((tag) => [
        tag,
        {
          content: 'text*',
          group: 'block',
          parseDOM: [{ tag }],
          toDOM: () => [tag, 0]
        }
      ])
    ),
    text: {}
  },
  marks: {
    strong: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }], toDOM: () => ['strong', 0] },
    em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] }
  }
})
const { strong, em } = schema.marks
const blocks = tags.map((t) => setBlockType(schema.nodes[t]))
const commands = [...blocks, toggleMark(strong), toggleMark(em), undo, redo]
const labels = ['Текст', 'Заголовок', 'Підзаголовок', 'Цитата', 'Жирний', 'Курсив', 'Скасувати', 'Повторити']
window.mountWriter = (container, lines, onChange) => {
  const toolbar = document.getElementById('formatBar')
  const buttons = labels.map((label, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = [...labels.slice(0, 4), 'B', 'I', '↶', '↷'][i]
    button.title = label
    button.setAttribute('aria-label', label)
    button.onmousedown = (e) => e.preventDefault()
    button.onclick = () => {
      view.focus()
      commands[i](view.state, view.dispatch, view)
      view.focus()
    }
    return button
  })
  toolbar.replaceChildren(...buttons)
  const doc = schema.node(
    'doc',
    null,
    lines.map(({ tag, segments, text }) =>
      schema.node(
        tag,
        null,
        segments
          .filter((s) => s.end > s.start)
          .map(({ start, end, style }) =>
            schema.text(
              text.slice(start, end),
              [strong, em].flatMap((m, i) => (style & (1 << i) ? [m.create()] : []))
            )
          )
      )
    )
  )
  const state = EditorState.create({
    doc,
    plugins: [
      history(),
      keymap({
        'Mod-z': undo,
        'Shift-Mod-z': redo,
        'Mod-y': redo,
        'Mod-b': commands[4],
        'Mod-i': commands[5],
        'Shift-Enter': baseKeymap.Enter
      }),
      keymap(baseKeymap)
    ]
  })
  function update(s) {
    const { selection: q } = s
    buttons.forEach((b, i) => {
      if (i >= 6) {
        b.disabled = !commands[i](s)
        return
      }
      const mark = [strong, em][i - 4]
      const active =
        i < 4
          ? q.$from.parent.type.name === tags[i]
          : q.empty
            ? mark.isInSet(s.storedMarks || q.$from.marks())
            : s.doc.rangeHasMark(q.from, q.to, mark)
      b.setAttribute('aria-pressed', String(!!active))
    })
  }
  const view = new EditorView(container, {
    state,
    attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Текст', lang: 'uk' },
    scrollMargin: { top: 180, bottom: 100, left: 8, right: 8 },
    dispatchTransaction(tr) {
      const next = this.state.apply(tr)
      this.updateState(next)
      update(next)
      if (!tr.docChanged) return
      const text = [],
        format = []
      next.doc.forEach((block) => {
        text.push(block.textContent)
        const runs = []
        block.forEach((n) =>
          runs.push([n.text.length, (strong.isInSet(n.marks) ? 1 : 0) + (em.isInSet(n.marks) ? 2 : 0)])
        )
        format.push([block.type.name, runs])
      })
      onChange(text.join('\n'), format)
    }
  })
  update(state)
  return view
}
