// TeakScripts "Classic" template: a two-column layout modeled on the deedy resume.
// The resume arrives as JSON in sys.inputs.resume. Values are inserted as strings,
// so user text is always plain text, never Typst markup.

#let r = json(bytes(sys.inputs.resume))

#set page(paper: "us-letter", margin: (x: 1.25cm, y: 0.75cm))
#set text(font: "Lato", size: 9pt, fill: rgb("#333333"))
#set par(leading: 0.55em)
#set list(indent: 2pt, body-indent: 5pt, spacing: 0.45em)

#let accent = rgb("#555555")

#let section-heading(t) = block(above: 12pt, below: 7pt,
  text(size: 14pt, fill: accent, upper(t)))

#let meta-text(t) = text(font: "Raleway", weight: "extralight", size: 8pt, t)

#let entry(e, bulleted) = block(below: 7pt, breakable: true)[
  #if e.title != "" { text(weight: "bold", size: 10pt, upper(e.title)) }
  #if e.subtitle != "" { text(font: "Raleway", weight: "medium", size: 9.5pt, " | " + e.subtitle) }
  #if e.meta != "" { linebreak(); meta-text(e.meta) }
  #if e.bullets.len() > 0 {
    v(2pt, weak: true)
    if bulleted { list(..e.bullets.map(b => [#b])) } else { e.bullets.map(b => [#b]).join(linebreak()) }
  }
]

#let column(name) = [
  #for s in r.sections.filter(s => s.column == name) [
    #section-heading(s.heading)
    #for e in s.entries { entry(e, name == "main") }
  ]
]

// Contact lines that are emails, phones, or websites are clickable (links computed in the app).
#let contact-item(i, c) = {
  let url = r.at("contactLinks", default: ()).at(i, default: "")
  if url != "" { link(url, c) } else { c }
}

#align(center)[
  #text(weight: "light", size: 33pt, r.name)
  #v(-20pt)
  #meta-text(r.contact.enumerate().map(((i, c)) => contact-item(i, c)).join("   |   "))
]
#v(-4pt)
#line(length: 100%, stroke: 0.5pt + luma(180))

#grid(columns: (60%, 1fr), column-gutter: 16pt, column("main"), column("side"))
