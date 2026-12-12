-- book.lua — Pandoc filter: the book's Markdown conventions to bookstyle.sty.
--
-- Markdown is the source of the book; this filter is the only place that
-- knows how its conventions map onto LaTeX. A website reads the same files
-- with its own renderer for the same conventions (see README, "The book").
--
--   ::: {.theorem #thm:x title="Name"}   statement environments (theorem,
--   ...                                  lemma, proposition, corollary,
--   :::                                  definition, example, remark,
--                                        exercise, solution, proof, keyidea)
--   ::: {.notebook href="https://..."}   the pointer to an interactive version
--   [](#thm:x)                           a cross-reference: \cref{thm:x}
--   [](#thm:x){.Cref}                    the same at the start of a sentence
--   `path/to/file`{.coderef}             a file in the code repository
--   [term]{.index}                       an index entry (or entry="sort@shown")
--   $$ ... \label{eq:x} $$               a numbered equation (unlabelled: \[ \])
--   [@key], @key                         citations (natbib, with --natbib)

local ENVS = {
  theorem = true, lemma = true, proposition = true, corollary = true,
  definition = true, example = true, remark = true, exercise = true,
  solution = true, proof = true, keyidea = true,
}

local function raw(s) return pandoc.RawBlock('latex', s) end
local function rawi(s) return pandoc.RawInline('latex', s) end

-- Titles may carry inline Markdown; render them to LaTeX.
local function latex_inlines(text)
  local doc = pandoc.read(text, 'markdown')
  local out = pandoc.write(doc, 'latex')
  return (out:gsub('%s+$', ''))
end

function Div(el)
  for _, cls in ipairs(el.classes) do
    if ENVS[cls] then
      local open = '\\begin{' .. cls .. '}'
      local title = el.attributes.title
      if title then open = open .. '[' .. latex_inlines(title) .. ']' end
      if el.identifier ~= '' then open = open .. '\\label{' .. el.identifier .. '}' end
      -- Open and close on the first and last paragraph's own lines, so the
      -- text starts on the heading's line (no paragraph break after it).
      local blocks = el.content
      local first, last = blocks[1], blocks[#blocks]
      local close = '\\end{' .. cls .. '}'
      if first and (first.t == 'Para' or first.t == 'Plain') then
        first.content:insert(1, rawi(open .. ' '))
      else
        blocks:insert(1, raw(open))
      end
      last = blocks[#blocks]
      if last.t == 'Para' or last.t == 'Plain' then
        last.content:insert(rawi('\n' .. close))
      else
        blocks:insert(raw(close))
      end
      return blocks
    elseif cls == 'notebook' then
      local href = el.attributes.href or ''
      local body = pandoc.write(pandoc.Pandoc(el.content), 'latex'):gsub('%s+$', '')
      return raw('\\notebook{' .. href .. '}{' .. body .. '}')
    end
  end
end

function Link(el)
  local target = el.target
  if target:sub(1, 1) == '#' and #el.content == 0 then
    local cmd = el.classes:includes('Cref') and '\\Cref' or '\\cref'
    return rawi(cmd .. '{' .. target:sub(2) .. '}')
  end
end

function Code(el)
  if el.classes:includes('coderef') then
    return rawi('\\coderef{' .. el.text .. '}')
  end
end

function Span(el)
  if el.classes:includes('index') then
    local entry = el.attributes.entry or pandoc.utils.stringify(el.content)
    local out = el.content
    out:insert(rawi('\\index{' .. entry .. '}'))
    return out
  end
end

function Math(el)
  if el.mathtype == 'DisplayMath' and el.text:find('\\label{', 1, true) then
    return rawi('\\begin{equation}' .. el.text .. '\\end{equation}')
  end
end

-- Code blocks become listings with the book's language names, a caption and
-- a label, whatever languages Pandoc itself knows.
local LANG = { wgsl = 'WGSL', ts = 'TypeScript', typescript = 'TypeScript' }

function CodeBlock(el)
  local opts = {}
  local lang = el.classes[1]
  if lang then table.insert(opts, 'language=' .. (LANG[lang:lower()] or lang)) end
  if el.attributes.caption then
    table.insert(opts, 'caption={' .. latex_inlines(el.attributes.caption) .. '}')
  end
  if el.identifier ~= '' then table.insert(opts, 'label=' .. el.identifier) end
  local head = '\\begin{lstlisting}'
  if #opts > 0 then head = head .. '[' .. table.concat(opts, ', ') .. ']' end
  return raw(head .. '\n' .. el.text .. '\n\\end{lstlisting}')
end
