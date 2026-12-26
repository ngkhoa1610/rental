import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const dictionary = JSON.parse(
  readFileSync(new URL("src/lib/translations/vi.json", root), "utf8"),
);
const vietnameseLetter = /[À-ÖØ-öø-ỹ]/;

/** Functions that return a message. Their returned strings are scanned instead of the call. */
const messageFunctions = new Set([
  "rentalDateError",
  "credentialError",
  "signInError",
]);

/** Functions that show their first argument, besides set*Error, set*Notice and set*Message. */
const messageSinks = new Set(["notify", "reload", "refresh"]);

/** Objects whose values are messages. Their values are scanned instead of each lookup. */
const messageMaps = new Set(["actionSuccess"]);

const isSink = (name) =>
  messageSinks.has(name) || /^set\w*(Error|Notice|Message)$/.test(name);

/** Never shown as written, or already scanned elsewhere. Unused entries fail the test. */
const exemptions = [
  {
    file: "src/components/store/api-provider.tsx",
    text: "message",
    reason: "The notify implementation; every notify call is scanned",
  },
  {
    file: "src/components/admin/admin-data.tsx",
    text: "message",
    reason: "The reload implementation; every reload call is scanned",
  },
  ...["outcome(result, input.name)", "outcome(result, name)"].map((text) => ({
    file: "src/components/admin/admin-team.tsx",
    text,
    reason: "Vietnamese sentences of `outcome` around the name of the person",
  })),
  {
    file: "src/components/admin/admin-availability.tsx",
    text: "notice",
    reason: "The refresh implementation; every refresh call is scanned",
  },
  {
    file: "src/components/admin/admin-provider.tsx",
    text: "message",
    reason: "The notify implementation; every notify call is scanned",
  },
  {
    file: "src/server/http/handler.ts",
    text: "error.message",
    reason: "Passes on an ApiError whose message is scanned where it is thrown",
  },
  {
    file: "src/lib/api/http.ts",
    text: "error.message",
    reason:
      "Server message, scanned in src/server; the UI replaces unknown text",
  },
  {
    file: "src/lib/api/upload-image.ts",
    text: "result?.error?.message",
    reason:
      "Server message, scanned in src/server; the UI replaces unknown text",
  },
  {
    file: "src/lib/api/password.ts",
    text: "result?.error?.message",
    reason:
      "Server message, scanned in src/server; the UI replaces unknown text",
  },
  {
    file: "src/lib/api/http.ts",
    text: "API base must be a same-origin path.",
    reason: "Developer setup error; the base path is fixed in source",
  },
  {
    file: "src/components/store/api-provider.tsx",
    text: "useRentalApi requires ApiProvider.",
    reason: "Developer error; error.tsx shows its own fixed text",
  },
  {
    file: "src/components/admin/admin-provider.tsx",
    text: "useAdmin requires AdminProvider.",
    reason: "Developer error; error.tsx shows its own fixed text",
  },
  {
    file: "src/components/store/selection-provider.tsx",
    text: "useSelection must be used inside SelectionProvider",
    reason: "Developer error; error.tsx shows its own fixed text",
  },
  {
    file: "src/components/layout-preview/layout-preview.tsx",
    text: "Trạng thái đơn mẫu không hợp lệ.",
    reason: "Invalid sample data in source; error.tsx shows its own fixed text",
  },
];

/** The variable, parameter or function that a name refers to, or undefined. */
function declarationOf(identifier) {
  const named = (nodes) => {
    for (const node of nodes) {
      if (!node?.name) continue;
      if (!ts.isIdentifier(node.name)) {
        const found = named(node.name.elements);
        if (found) return found;
      } else if (node.name.text === identifier.text) return node;
    }
  };
  for (let scope = identifier.parent; scope; scope = scope.parent) {
    const found = named([
      ...(scope.parameters ?? []),
      ...(ts.isCatchClause(scope) ? [scope.variableDeclaration] : []),
      ...(scope.initializer?.declarations ?? []),
      ...(scope.statements ?? []).flatMap((statement) =>
        ts.isVariableStatement(statement)
          ? [...statement.declarationList.declarations]
          : ts.isFunctionDeclaration(statement)
            ? [statement]
            : [],
      ),
    ]);
    if (found) return found;
  }
}

function unwrap(node) {
  while (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isNonNullExpression(node)
  )
    node = node.expression;
  return node;
}

const calledName = (call) =>
  ts.isPropertyAccessExpression(call.expression)
    ? call.expression.name.text
    : call.expression.getText();

/**
 * Error text needs an exact key, even in Vietnamese, because errorText hides unknown text.
 * Not covered: message text passed as a component prop, t(variable), ApiError subclasses.
 */
function scan(file, code, keys = dictionary) {
  const source = ts.createSourceFile(
    file,
    code,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const problems = [];
  const report = (node, problem, text) =>
    problems.push({
      file,
      line:
        source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      problem,
      text,
    });
  const caught = new Set();

  /**
   * exact: needs a key even when already Vietnamese.
   * strict: text that cannot be read from source is a problem.
   */
  function check(node, { exact = false, strict = exact } = {}) {
    if (!node) return;
    node = unwrap(node);
    const again = (next) => check(next, { exact, strict });
    if (ts.isConditionalExpression(node)) {
      again(node.whenTrue);
      return again(node.whenFalse);
    }
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator === ts.SyntaxKind.QuestionQuestionToken ||
        operator === ts.SyntaxKind.BarBarToken
      ) {
        again(node.left);
        return again(node.right);
      }
      if (operator === ts.SyntaxKind.AmpersandAmpersandToken)
        return again(node.right);
    }
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) {
      const key = node.text.replace(/\s+/g, " ").trim();
      if (
        key &&
        !Object.hasOwn(keys, key) &&
        (exact || !vietnameseLetter.test(key))
      )
        report(node, "missing translation", key);
      return;
    }
    if (ts.isTemplateExpression(node))
      return report(node, "dynamic text", node.getText(source));
    if (!strict || node.kind === ts.SyntaxKind.NullKeyword) return;
    if (ts.isIdentifier(node)) {
      const found = declarationOf(node);
      if (
        found &&
        ts.isVariableDeclaration(found) &&
        found.initializer &&
        found.parent.flags & ts.NodeFlags.Const
      )
        return again(found.initializer);
    }
    if (
      ts.isCallExpression(node) &&
      [...messageFunctions, "errorText", "t", "translate"].includes(
        node.expression.getText(source),
      )
    )
      return;
    if (
      ts.isElementAccessExpression(node) &&
      messageMaps.has(node.expression.getText(source))
    )
      return;
    report(node, "dynamic text", node.getText(source));
  }

  /** Setters may also take a state object or an updater that returns one. */
  function checkSink(node) {
    if (!node) return;
    node = unwrap(node);
    if (ts.isArrowFunction(node) && !ts.isBlock(node.body))
      return checkSink(node.body);
    if (
      ts.isPrefixUnaryExpression(node) ||
      node.kind === ts.SyntaxKind.TrueKeyword ||
      node.kind === ts.SyntaxKind.FalseKeyword
    )
      return;
    if (!ts.isObjectLiteralExpression(node))
      return check(node, { strict: true });
    const texts = node.properties.filter((property) =>
      /^(text|message|error|notice)$/.test(property.name?.getText(source)),
    );
    if (!texts.length)
      return report(node, "dynamic text", node.getText(source));
    for (const property of texts)
      check(property.initializer ?? property.name, { strict: true });
  }

  function checkReturns(node) {
    if (ts.isReturnStatement(node)) check(node.expression, { exact: true });
    ts.forEachChild(node, checkReturns);
  }

  /** A caught error may only be inspected, rethrown or passed to errorText. */
  function checkCaught(node) {
    let outer = node;
    while (
      ts.isParenthesizedExpression(outer.parent) ||
      ts.isAsExpression(outer.parent) ||
      ts.isNonNullExpression(outer.parent)
    )
      outer = outer.parent;
    const { parent } = outer;
    if (
      ts.isThrowStatement(parent) ||
      (ts.isBinaryExpression(parent) &&
        parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) ||
      (ts.isPropertyAccessExpression(parent) &&
        /^(code|status|name)$/.test(parent.name.text)) ||
      (ts.isCallExpression(parent) &&
        parent.expression.getText(source) === "errorText")
    )
      return;
    report(node, "raw error text", parent.getText(source));
  }

  function visitCaught(node) {
    if (ts.isCatchClause(node) && node.variableDeclaration)
      caught.add(node.variableDeclaration);
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression)
    ) {
      const position = { catch: 0, then: 1 }[node.expression.name.text];
      let handler = node.arguments[position];
      if (handler) {
        handler = unwrap(handler);
        const found = ts.isIdentifier(handler) && declarationOf(handler);
        const target = found?.initializer ?? (found || handler);
        if (!ts.isFunctionLike(target))
          report(handler, "raw error text", handler.getText(source));
        else if (target.parameters[0]) caught.add(target.parameters[0]);
      }
    }
    ts.forEachChild(node, visitCaught);
  }

  function visit(node) {
    if (ts.isNewExpression(node)) {
      const name = node.expression.getText(source);
      if (name === "ApiError") check(node.arguments?.[1], { exact: true });
      // A plain server Error never leaves the server: errorResponse replaces it.
      if (name === "Error" && !file.startsWith("src/server/"))
        check(node.arguments?.[0], { exact: true });
    }
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === "message" &&
      ts.isPropertyAssignment(node.parent.parent) &&
      node.parent.parent.name.getText(source) === "error"
    )
      check(node.initializer, { exact: true });
    if (ts.isFunctionDeclaration(node) && messageFunctions.has(node.name?.text))
      checkReturns(node.body);
    if (
      ts.isVariableDeclaration(node) &&
      messageMaps.has(node.name.getText(source))
    )
      for (const property of node.initializer.properties)
        check(property.initializer ?? property.name, { strict: true });
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(source);
      if (name === "t" || name === "translate") check(node.arguments[0]);
      if (isSink(calledName(node))) checkSink(node.arguments[0]);
    }
    if (
      ts.isJsxElement(node) &&
      node.openingElement.tagName.getText(source) === "T"
    )
      for (const child of node.children)
        check(ts.isJsxExpression(child) ? child.expression : child);
    if (isInterface) {
      if (caught.has(node) && !ts.isIdentifier(node.name))
        report(node, "raw error text", node.name.getText(source));
      const isCaught =
        ts.isIdentifier(node) &&
        node.parent.name !== node &&
        caught.has(declarationOf(node));
      if (isCaught) checkCaught(node);
      // Shorthand { error } and errors received any other way, such as a prop.
      if (
        ts.isShorthandPropertyAssignment(node) &&
        caught.has(declarationOf(node.name))
      )
        report(node, "raw error text", node.getText(source));
      if (
        ts.isPropertyAccessExpression(node) &&
        node.name.text === "message" &&
        /(^|\.)(e|err|error|failure|reason)$/.test(
          node.expression.getText(source),
        ) &&
        !caught.has(declarationOf(node.expression))
      )
        report(node, "raw error text", node.getText(source));
    }
    ts.forEachChild(node, visit);
  }

  const isInterface = /^src\/(components|app)\//.test(file);
  if (isInterface) visitCaught(source);
  visit(source);
  return problems;
}

function sourceFiles() {
  return readdirSync(new URL("src/", root), { recursive: true })
    .map((path) => `src/${path.replaceAll("\\", "/")}`)
    .filter(
      (path) => /\.tsx?$/.test(path) && !path.startsWith("src/generated/"),
    );
}

test("every message the interface can show has a Vietnamese entry", () => {
  const unused = new Set(exemptions);
  const problems = sourceFiles()
    .flatMap((file) => scan(file, readFileSync(new URL(file, root), "utf8")))
    .filter(({ file, text }) => {
      const match = exemptions.find(
        (item) => item.file === file && item.text === text,
      );
      unused.delete(match);
      return !match;
    });
  assert.deepEqual(
    problems.map(
      ({ file, line, problem, text }) =>
        `${file}:${line}: ${problem}: ${JSON.stringify(text)}`,
    ),
    [],
  );
  assert.deepEqual([...unused], [], "Remove exemptions that no longer apply");
});

test("the scan reports missing, conditional, dynamic and raw messages", () => {
  const found = (file, code) =>
    scan(file, code, { Known: "Đã biết" }).map(
      ({ line, problem, text }) => `${line} ${problem}: ${text}`,
    );
  assert.deepEqual(
    found(
      "src/server/example.ts",
      [
        'throw new ApiError("CONFLICT", "Known");',
        'throw new ApiError("CONFLICT", "New failure.");',
        'throw new ApiError("CONFLICT", `${name} failed.`);',
        'throw new ApiError("CONFLICT", reason);',
        'throw new Error("Server internals");',
        'Response.json({ error: { code: "X", message: "New response." } });',
        "const invalid = rentalDateError(input);",
        'throw new ApiError("VALIDATION", invalid);',
        'function rentalDateError() { return bad ? "New date error." : null; }',
      ].join("\n"),
    ),
    [
      "2 missing translation: New failure.",
      "3 dynamic text: `${name} failed.`",
      "4 dynamic text: reason",
      "6 missing translation: New response.",
      "9 missing translation: New date error.",
    ],
  );
  assert.deepEqual(
    found(
      "src/components/example.tsx",
      [
        't(ready ? "Known" : "New hint.");',
        'throw new Error("Câu mới");',
        'setError(failure instanceof Error ? failure.message : "New fallback.");',
        'const view = <T>{ready ? "Known" : "New label"}</T>;',
      ].join("\n"),
    ),
    [
      "1 missing translation: New hint.",
      "2 missing translation: Câu mới",
      "3 dynamic text: failure.message",
      "3 missing translation: New fallback.",
      "3 raw error text: failure.message",
      "4 missing translation: New label",
    ],
  );
});

test("the scan reports text it cannot read in notices and setters", () => {
  const found = (code) =>
    scan("src/components/example.tsx", code, { Known: "Đã biết" }).map(
      ({ problem, text }) => `${problem}: ${text}`,
    );
  const cases = {
    "notify(value);": ["dynamic text: value"],
    "context.notify(value);": ["dynamic text: value"],
    "reload(value);": ["dynamic text: value"],
    "setError(value);": ["dynamic text: value"],
    "setSaveNotice(result.text);": ["dynamic text: result.text"],
    'setMessage("Failed: " + value);': ['dynamic text: "Failed: " + value'],
    "setNotice(describe(value));": ["dynamic text: describe(value)"],
    'setMessage({ text: "New notice.", name });': [
      "missing translation: New notice.",
    ],
    "setMessage({ text: value, name });": ["dynamic text: value"],
    "setNotice((previous) => ({ ...previous, message }));": [
      "dynamic text: message",
    ],
    "setNotice({ body: value });": ["dynamic text: { body: value }"],
    'const text = ok ? "Known" : "New one."; setNotice(text);': [
      "missing translation: New one.",
    ],
    "let text = first; setNotice(text);": ["dynamic text: text"],
    "function a() { const text = t('Known'); } function b(text) { setNotice(text); }":
      ["dynamic text: text"],
    'const actionSuccess = { save: "Known", remove: "New toast." };': [
      "missing translation: New toast.",
    ],
    'setError(""); setNotice("Known"); setHasError(!value); reload();': [],
    "setError(errorText(failure)); notify(t(value));": [],
    "const message = actionSuccess[operation]; notify(message);": [],
    'setMessage({ text: "Known", name: product.name });': [],
  };
  for (const [code, expected] of Object.entries(cases))
    assert.deepEqual(found(code), expected, code);
});

test("the scan reports raw caught errors whatever they are called", () => {
  const raw = (code) => {
    const problems = scan("src/components/example.tsx", code, {});
    return problems
      .filter(({ problem }) => problem === "raw error text")
      .map(({ text }) => text);
  };
  const cases = {
    "load().catch((reason) => show(reason.message));": ["reason.message"],
    "load().catch((x) => show(x?.message));": ["x?.message"],
    "load().then(done, (x) => show(x.message));": ["x.message"],
    "load().catch(({ message }) => show(message));": ["{ message }"],
    "load().catch(show);": ["show"],
    "const fail = (x) => show(x.message); load().catch(fail);": ["x.message"],
    "function fail(x) { show(x.message); } load().catch(fail);": ["x.message"],
    "try { a(); } catch (failure) { show(String(failure)); }": [
      "String(failure)",
    ],
    "try { a(); } catch (x) { show((x as Error).message); }": [
      "(x as Error).message",
    ],
    "try { a(); } catch (x) { show(`${x}`); }": ["x}`"],
    "try { a(); } catch (x) { setState({ x }); }": ["x"],
    "try { a(); } catch (x) { const { message } = x; }": ["{ message } = x"],
    "try { a(); } catch ({ message }) { show(message); }": ["{ message }"],
    "const view = <p>{props.error.message}</p>;": ["props.error.message"],
    'try { a(); } catch (x) { if (x instanceof ApiError && x.code === "ABORTED") throw x; setError(errorText(x)); }':
      [],
    "load().catch(() => null);": [],
    "try { a(); } catch (x) { items.map((x) => x.label); }": [],
  };
  for (const [code, expected] of Object.entries(cases))
    assert.deepEqual(raw(code), expected, code);
});

/** Pages and components that customers see. */
const isCustomerFile = (file) =>
  /^src\/(app|components\/(store|layout|ui))\//.test(file) &&
  !/^src\/app\/(admin|api|layout-preview)\//.test(file);

/** Shown as written, on elements and components: these must already be Vietnamese. */
const writtenProps = new Set([
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "alt",
  "placeholder",
  "caption",
  "text",
  "message",
  "advice",
]);

/** Translated by the component that receives them, so a dictionary key is enough. */
const translatedProps = new Set([
  "title",
  "label",
  "description",
  "eyebrow",
  "heading",
  "hint",
  "availability",
]);

/** Tags that translate their text. The scan above already checks <T>. */
const translatingTags = new Set(["T", "FaqHeading"]);

/** Shown as written. Each entry matches a whole phrase; unused entries fail the test. */
const keptPhrases = [
  // Brand and familiar interface words.
  "Elmee",
  "ELMEE",
  "LOCAL BRAND FASHION",
  "Email",
  "Size",
  // Vietnamese written without accents.
  "Trang",
  "Xem",
  // Unit.
  "cm",
];

const oldNames = /rental\s+store|bản trải nghiệm/i;

/** "{}" and "%s" stand for values that are inserted when the page runs. */
const phrasesOf = (text) =>
  text
    .split(/\s[—–·|/→]\s/)
    .map((phrase) =>
      phrase
        .replace(/\{\}|%s/g, " ")
        .replace(/\s+/g, " ")
        .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""),
    )
    .filter((phrase) => /\p{L}/u.test(phrase));

/**
 * Text that customers see without a translation call.
 * Not covered: values from data such as {item.title}, English that is mixed into
 * a phrase that also has Vietnamese letters, and strings in props, object fields
 * or helper calls whose names are not listed here.
 */
function scanCustomer(file, code, keys = dictionary, kept = keptPhrases) {
  const source = ts.createSourceFile(
    file,
    code,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const problems = [];
  const usedPhrases = new Set();
  const report = (node, problem, text) =>
    problems.push({
      file,
      line:
        source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      problem,
      text,
    });

  /** A prop that a component reads, such as { label = "Close" }. */
  const isTextProp = (binding, names) => {
    const parameter = binding.parent.parent;
    return (
      ts.isParameter(parameter) &&
      /^[A-Z]/.test(
        (parameter.parent.name ?? parameter.parent.parent.name)?.getText(
          source,
        ) ?? "",
      ) &&
      names.has(
        (binding.propertyName ?? binding.name)
          .getText(source)
          .replace(/^["']|["']$/g, ""),
      )
    );
  };

  function checkText(node, text, translated) {
    const key = text.replace(/\s+/g, " ").trim();
    if (translated && Object.hasOwn(keys, key)) return;
    for (const phrase of phrasesOf(text)) {
      if (vietnameseLetter.test(phrase)) continue;
      if (kept.includes(phrase)) usedPhrases.add(phrase);
      else report(node, "untranslated text", phrase);
    }
  }

  /** translated: the component looks the text up, so a dictionary key is enough. */
  function check(node, translated = false) {
    if (!node) return;
    node = unwrap(node);
    const again = (next) => check(next, translated);
    if (ts.isJsxExpression(node)) return again(node.expression);
    if (ts.isConditionalExpression(node)) {
      again(node.whenTrue);
      // The English branch of isVi never runs because the interface is Vietnamese only.
      if (node.condition.getText(source) !== "isVi") again(node.whenFalse);
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (operator !== ts.SyntaxKind.AmpersandAmpersandToken) again(node.left);
      return again(node.right);
    }
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node))
      return checkText(node, node.text, translated);
    if (ts.isTemplateExpression(node)) {
      checkText(
        node,
        [
          node.head.text,
          ...node.templateSpans.map(({ literal }) => literal.text),
        ].join("{}"),
        false,
      );
      for (const span of node.templateSpans) check(span.expression);
      return;
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(source) === "labelText"
    )
      return check(node.arguments[1]);
    if (ts.isIdentifier(node)) {
      const found = declarationOf(node);
      if (
        found &&
        ts.isVariableDeclaration(found) &&
        ts.isIdentifier(found.name) &&
        found.initializer &&
        found.parent.flags & ts.NodeFlags.Const
      )
        again(found.initializer);
      // A component must translate its text props, because callers may pass a key.
      if (
        !translated &&
        found &&
        ts.isBindingElement(found) &&
        isTextProp(found, translatedProps)
      )
        report(node, "prop shown without translation", node.text);
    }
  }

  /** Every title and description inside metadata, including nested title objects. */
  function checkMetadata(node, isShown = false) {
    if (
      ts.isPropertyAssignment(node) ||
      ts.isShorthandPropertyAssignment(node)
    ) {
      const shown =
        isShown || /^(title|description)$/.test(node.name.getText(source));
      const value = node.initializer ?? node.name;
      if (shown && !ts.isObjectLiteralExpression(unwrap(value)))
        return check(value);
      return checkMetadata(value, shown);
    }
    ts.forEachChild(node, (child) => checkMetadata(child, isShown));
  }

  function visit(node, inMetadata = false) {
    if (
      (ts.isStringLiteralLike(node) ||
        ts.isJsxText(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)) &&
      oldNames.test(node.text)
    )
      report(node, "old name", node.text.replace(/\s+/g, " ").trim());
    if (
      (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) &&
      /^(metadata|generateMetadata)$/.test(node.name?.getText(source))
    ) {
      checkMetadata(node);
      inMetadata = true;
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const tag = node.openingElement?.tagName.getText(source);
      for (const child of node.children)
        if (tag !== "T" && (ts.isJsxText(child) || ts.isJsxExpression(child)))
          check(child, translatingTags.has(tag));
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(source);
      const isComponent = /^[A-Z]/.test(
        node.parent.parent.tagName.getText(source),
      );
      if (writtenProps.has(name) || (name === "title" && !isComponent))
        check(node.initializer);
      else if (isComponent && translatedProps.has(name))
        check(node.initializer, true);
    }
    if (ts.isBindingElement(node) && node.initializer) {
      if (isTextProp(node, translatedProps)) check(node.initializer, true);
      else if (isTextProp(node, writtenProps)) check(node.initializer);
    }
    if (
      !inMetadata &&
      ts.isPropertyAssignment(node) &&
      translatedProps.has(node.name.getText(source))
    )
      check(node.initializer, true);
    ts.forEachChild(node, (child) => visit(child, inMetadata));
  }
  visit(source);
  return { problems, usedPhrases };
}

test("customers see Vietnamese in titles, labels and text outside translation calls", () => {
  const unused = new Set(keptPhrases);
  const problems = sourceFiles()
    .filter(isCustomerFile)
    .flatMap((file) => {
      const result = scanCustomer(
        file,
        readFileSync(new URL(file, root), "utf8"),
      );
      for (const phrase of result.usedPhrases) unused.delete(phrase);
      return result.problems;
    });
  assert.deepEqual(
    problems.map(
      ({ file, line, problem, text }) =>
        `${file}:${line}: ${problem}: ${JSON.stringify(text)}`,
    ),
    [],
  );
  assert.deepEqual([...unused], [], "Remove kept phrases that no longer apply");
});

test("no translation uses an old name", () => {
  assert.deepEqual(
    Object.values(dictionary).filter((text) => oldNames.test(text)),
    [],
  );
});

test("every customer page has its own Vietnamese tab title", () => {
  const pages = [
    "src/app/not-found.tsx",
    ...sourceFiles().filter((file) =>
      /^src\/app\/\(store\)\/.*page\.tsx$/.test(file),
    ),
  ];
  assert.ok(pages.length > 8);
  const withoutTitle = pages.filter((file) => {
    const code = readFileSync(new URL(file, root), "utf8");
    const metadata = code.match(
      /export (const metadata\b[^]*?\n?\}\)?;|async function generateMetadata\b[^]*?\n\}\n)/,
    )?.[0];
    return !/title:\s*["`][^"`]*(— Elmee|Elmee — )/.test(metadata ?? "");
  });
  assert.deepEqual(withoutTitle, []);
});

test("the customer scan reports each kind of English text and accepts valid text", () => {
  const found = (code) =>
    scanCustomer(
      "src/app/(store)/example.tsx",
      code,
      { "Known label": "Nhãn đã biết" },
      ["Elmee", "Xem"],
    ).problems.map(({ problem, text }) => `${problem}: ${text}`);
  const english = (...texts) =>
    texts.map((text) => `untranslated text: ${text}`);
  const cases = {
    // Tab titles and descriptions.
    'export const metadata = { title: "Rental orders — Elmee" };':
      english("Rental orders"),
    'export const metadata = { title: { default: "Home page", template: "%s — Shop" } };':
      english("Home page", "Shop"),
    'export const metadata = { title: "Giỏ thuê", description: "Your next look." };':
      english("Your next look"),
    'export const metadata = { title: "Known label" };': english("Known label"),
    'export async function generateMetadata() { return found ? { title: `${name} — Shop` } : { title: "Look not found — Elmee" }; }':
      english("Shop", "Look not found"),
    'export const metadata = { title: "Giỏ thuê — Elmee", description: "Xem giỏ thuê." };':
      [],
    "export async function generateMetadata() { return { title: `${name} — Elmee`, description: product.description }; }":
      [],
    // JSX text.
    "const view = <p>Close</p>;": english("Close"),
    "const view = <><b>Xem</b> Read more</>;": english("Read more"),
    'const view = <p>{open ? "Close" : "Mở"}</p>;': english("Close"),
    'const view = <p>{ready && "Ready now"}{name || "No name"}</p>;': english(
      "Ready now",
      "No name",
    ),
    'const label = "Close it"; const view = <p>{label}</p>;':
      english("Close it"),
    "const view = <p>Known label</p>;": english("Known label"),
    'const view = <p><T>{"Known label"}</T> · {t("Known label")} × 2 ↗ {name}</p>;':
      [],
    // Attributes.
    'const view = <nav aria-label="Breadcrumb" />;': english("Breadcrumb"),
    'const view = <img alt="Red dress" />;': english("Red dress"),
    'const view = <Photo alt="Red dress" />;': english("Red dress"),
    'const view = <input placeholder="Your name" title="Name field" />;':
      english("Your name", "Name field"),
    'const view = <nav aria-label="Known label" className="store nav" />;':
      english("Known label"),
    'const view = <img alt="" aria-label={t("Known label")} />;': [],
    // Component props and their default values.
    'const view = <Contact label="Ask us" />;': english("Ask us"),
    'const view = <Contact label={ready ? "Known label" : "Ask us"} message="Please help" />;':
      english("Ask us", "Please help"),
    'const view = <Heading title="Known label" description="Mô tả" variant="outline" />;':
      [],
    'function Contact({ label = "Ask us" }) { return <T>{label}</T>; }':
      english("Ask us"),
    'function Contact({ label = "Known label", message = "" }) { return <b title={message}>{t(label)}</b>; }':
      [],
    "function Contact({ label }) { return <b>{label}</b>; }": [
      "prop shown without translation: label",
    ],
    'const items = [{ label: "New item", href: "/new" }];': english("New item"),
    // Templates.
    "const view = <b aria-label={`View ${name}`} />;": english("View"),
    "const view = <p>{`Xem ${count} mẫu`}</p>;": [],
    'const view = <p>{`${count} ${count > 1 ? "looks" : "mẫu"}`}</p>;':
      english("looks"),
    // The interface is Vietnamese only, so these English branches never run.
    "const view = <b aria-label={isVi ? `Xem ${name}` : `View ${name}`} />;":
      [],
    'const view = <p>{labelText("Reset", "Đặt lại")}</p>;': [],
    'const view = <p>{labelText("Reset", "Reset")}</p>;': english("Reset"),
    // Old names, wherever the text is.
    'const view = <T>{"Elmee, RENTAL STORE"}</T>;': [
      "old name: Elmee, RENTAL STORE",
    ],
    'const note = "Bản trải nghiệm chưa có thông tin.";': [
      "old name: Bản trải nghiệm chưa có thông tin.",
    ],
  };
  for (const [code, expected] of Object.entries(cases))
    assert.deepEqual(found(code), expected, code);
});

test("the customer scan covers customer files only", () => {
  const customer = [
    "src/app/layout.tsx",
    "src/app/(store)/cart/page.tsx",
    "src/components/store/catalog.tsx",
    "src/components/layout/site-header.tsx",
    "src/components/ui/sheet.tsx",
  ];
  const others = [
    "src/app/admin/page.tsx",
    "src/app/api/route.ts",
    "src/app/layout-preview/page.tsx",
    "src/components/admin/admin-shell.tsx",
    "src/components/layout-preview/layout-preview.tsx",
  ];
  assert.deepEqual([...customer, ...others].filter(isCustomerFile), customer);
});
