"use strict";

const {createContext, useContext, createElement: h, useEffect, useRef, useState} = React;
const stages = [
  {id: "lead", label: "待接洽", color: "slate"},
  {id: "contact", label: "沟通中", color: "blue"},
  {id: "trial", label: "体验中", color: "violet"},
  {id: "advance", label: "推进中", color: "amber"},
  {id: "done", label: "已商用", color: "green"},
];
const products = {code: "码道", maas: "MaaS"};
const selectedProducts = customer => customer.product.split(",");
const blank = {name: "", sa: "", bd: "", developers: "", tools: "", scenario: "", voucher: "", product: "code", status: "lead", feedback: "", plan: ""};
const Language = createContext(null);
const english = {
  "待接洽": "To contact",
  "沟通中": "In discussion",
  "体验中": "In trial",
  "推进中": "In progress",
  "已商用": "In production",
  "码道": "Maodao",
  "研发人数": "Engineering headcount",
  "使用的 AI Coding 工具": "AI coding tools",
  "AI 场景": "AI use cases",
  "产品体验反馈": "Product feedback",
  "拖动客户卡片": "Drag customer card",
  "码道体验券情况": "Maodao trial vouchers",
  "下一步": "Next steps",
  "编辑 {name}": "Edit {name}",
  "保存失败，请重试": "Could not save. Try again.",
  "编辑客户": "Edit customer",
  "新增客户": "Add customer",
  "关闭": "Close",
  "客户名称 *": "Customer name *",
  "例如：某某科技有限公司": "e.g. Example Technology Ltd.",
  "推进阶段": "Stage",
  "关注产品": "Products",
  "例如：已发放 10 张，已使用 4 张": "e.g. 10 issued, 4 used",
  "新增产品体验反馈": "Add product feedback",
  "保存后追加为一条反馈，自动记录时间": "A timestamped entry will be added when you save",
  "后续推进计划": "Follow-up plan",
  "记录下一步行动、时间和负责人": "Next action, timing and owner",
  "确认删除「{name}」？此操作无法撤销。": "Delete “{name}”? This action is permanent.",
  "确认删除": "Confirm deletion",
  "删除客户": "Delete customer",
  "取消": "Cancel",
  "保存中…": "Saving…",
  "保存客户": "Save customer",
  "已移至「{stage}」": "Moved to “{stage}”",
  "状态保存失败。请重试。": "Could not save stage. Try again.",
  "客户资料已保存": "Customer saved",
  "客户已删除": "Customer deleted",
  "云拓": "Yuntuo",
  "客户推进工作台": "Customer workspace",
  "客户看板": "Customer board",
  "本地工作区": "Local workspace",
  "华为云 · 产品推广": "Huawei Cloud · Product adoption",
  "客户推进看板": "Customer adoption board",
  "跟踪码道与 MaaS 的客户进展、体验反馈与下一步计划。": "Track customer progress, feedback and next steps for Maodao and MaaS.",
  "全部客户统计": "Customer statistics",
  "客户总数": "Total customers",
  "全部推进阶段": "All stages",
  "码道客户": "Maodao customers",
  "华为云码道": "Huawei Cloud Maodao",
  "MaaS 客户": "MaaS customers",
  "模型即服务": "Model as a Service",
  "占全部客户 {percent}%": "{percent}% of all customers",
  "完成推进的客户": "Customers in production",
  "拖拽客户卡片，松手后自动保存状态": "Drag and drop cards to update their stage",
  "搜索客户…": "Search customers…",
  "搜索客户": "Search customers",
  "按产品筛选": "Filter by product",
  "全部": "All",
  "正在读取客户数据…": "Loading customers…",
  "客户数据读取失败。": "Could not load customers.",
  "重试": "Retry",
  "在{stage}新增客户": "Add customer in {stage}",
  "无匹配客户": "No matching customers",
  "暂无客户": "No customers yet",
  "显示 {visible} / {total} 位客户": "Showing {visible} / {total} customers",
  "正在保存状态…": "Saving stage…",
  "数据保存在本机": "Data stored locally",
  "关闭提示": "Dismiss notification",
  "语言": "Language",
  "导出所有客户": "Export all customers",
  "正在导出…": "Exporting…",
  "客户导出失败，请重试": "Could not export customers. Try again.",
  "客户编号": "Customer ID",
  "客户名称": "Customer name",
  "最后更新时间": "Last updated",
  "操作失败，请重试": "Operation failed. Try again.",
  "请提交有效的 JSON 数据": "Submit valid JSON.",
  "保存请求编号无效": "Invalid save request ID.",
  "保存请求已用于其他内容": "This save request ID was used for different content.",
  "资料已在其他窗口更新，请重新打开客户资料后再修改": "This customer was updated in another window. Reopen the customer before editing.",
  "客户字段无效": "Invalid customer fields.",
  "研发人数须为非负整数": "Engineering headcount must be a non-negative integer.",
  "请输入客户名称": "Enter a customer name.",
  "请至少选择一个有效的产品": "Select at least one valid product.",
  "请选择有效的推进阶段": "Select a valid stage.",
  "客户已被删除或不存在": "Customer was deleted or does not exist.",
  "数据库操作失败，请重试": "Database operation failed. Try again.",
  "字段长度超出限制（{limit} 字）或格式无效": "A field exceeds {limit} characters or has an invalid format."
};

function translate(language, message, values = {}) {
  const text = language === "en" ? english[message] ?? message : message;
  return text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
}

function errorText(error, t) {
  const message = error.apiMessage;
  const limit = message?.match(/^字段长度超出限制（(\d+) 字）或格式无效$/);
  if (limit) return t("字段长度超出限制（{limit} 字）或格式无效", {limit: limit[1]});
  return t(message || "操作失败，请重试");
}

function customerCsv(customers, t) {
  const headers = ["客户编号", "客户名称", "关注产品", "推进阶段", ...Object.values(profileLabels),
    "码道体验券情况", "产品体验反馈", "后续推进计划", "最后更新时间"];
  const rows = customers.map(customer => [
    customer.id, customer.name, selectedProducts(customer).map(id => t(products[id])).join(" / "),
    t(stages.find(stage => stage.id === customer.status)?.label ?? customer.status),
    ...Object.keys(profileLabels).map(key => customer[key]), customer.voucher,
    (customer.entries || []).map(entry => entry.created_at + " " + entry.body).join("\n"),
    customer.plan, customer.updated_at,
  ]);
  const cell = value => {
    const text = String(value ?? "");
    // Keep customer-entered content from being interpreted as a spreadsheet formula.
    const safe = /^[\t\r\n]|^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  return "\uFEFF" + [headers.map(label => t(label)), ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
const paths = {
  cloud: "M7 18h11a4 4 0 0 0 .5-8 6.5 6.5 0 0 0-12.4 1.4A3.4 3.4 0 0 0 7 18Z",
  board: "M4 5h16v14H4z M10 5v14 M15 5v14",
  plus: "M12 5v14M5 12h14",
  search: "m20 20-4.5-4.5M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z",
  users: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.9M13.5 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17 4a4 4 0 0 1 0 7",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5",
  check: "m8 12 3 3 5-6m6 3a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  edit: "m13 6 5 5M4 20l4-.8L20 7l-3-3L5 16l-1 4Z",
  close: "m6 6 12 12M18 6 6 18",
  grip: "M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01",
  inbox: "M4 4h16l2 11v5H2v-5L4 4Zm-2 11h6l2 2h4l2-2h6",
};
function Icon({name, size = 18}) {
  return h("svg", {width: size, height: size, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", strokeWidth: name === "grip" ? 2.8 : 1.7,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true},
  h("path", {d: paths[name]}));
}
function icon(name, size) { return h(Icon, {name, size}); }

async function request(method = "GET", id, body) {
  const response = await fetch("/api/customers" + (id == null ? "" : "/" + id), {
    method,
    headers: body ? {"Content-Type": "application/json"} : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {apiMessage: data.error, status: response.status});
  return data;
}
function Metric({label, count, symbol, color, detail}) {
  return h("section", {className: "metric"},
    h("div", {className: "metric-top"}, h("span", null, label),
      h("span", {className: "metric-icon " + color}, icon(symbol, 20))),
    h("strong", null, count), h("small", null, detail));
}
const profileLabels = {sa: "SA", bd: "BD", developers: "研发人数", tools: "使用的 AI Coding 工具", scenario: "AI 场景"};
function FeedbackHistory({entries}) {
  const {t, locale} = useContext(Language);
  if (!entries?.length) return null;
  return h("details", {className: "history"},
    h("summary", null, t("产品体验反馈") + " (" + entries.length + ")"),
    h("ol", null, entries.map(entry => h("li", {key: entry.id},
      h("time", {dateTime: entry.created_at}, new Date(entry.created_at).toLocaleString(locale)),
      h("p", null, entry.body)))));
}
function CustomerCard({customer, busy, onEdit, onDrag, onEnd}) {
  const {t, locale} = useContext(Language);
  return h("article", {className: "customer-card" + (busy ? " saving" : ""), draggable: !busy,
    onDragStart: onDrag, onDragEnd: onEnd},
    h("div", {className: "card-head"},
      h("span", {className: "avatar " + selectedProducts(customer)[0]}, customer.name.slice(0, 2)),
      h("button", {className: "card-title", onClick: onEdit, disabled: busy, title: customer.name}, customer.name),
      h("span", {className: "grip", title: t("拖动客户卡片")}, icon("grip", 15))),
    h("div", {className: "card-meta"},
      selectedProducts(customer).map(id => h("span", {key: id, className: "product " + id}, t(products[id])))),
    Object.entries(profileLabels).map(([key, label]) => customer[key] && h("div", {className: "card-note", key},
      h("small", null, t(label)), h("p", null, customer[key]))),
    selectedProducts(customer).includes("code") && customer.voucher && h("div", {className: "card-note"},
      h("small", null, t("码道体验券情况")), h("p", null, customer.voucher)),
    h(FeedbackHistory, {entries: customer.entries}),
    customer.plan && h("div", {className: "card-note"},
      h("small", null, t("下一步")), h("p", null, customer.plan)),
    h("footer", {className: "card-foot"},
      h("span", null, new Date(customer.updated_at).toLocaleDateString(locale, {month: "2-digit", day: "2-digit"})),
      h("button", {className: "icon-button", type: "button", onClick: onEdit, disabled: busy,
        "aria-label": t("编辑 {name}", {name: customer.name})}, icon("edit", 15))));
}
function Editor({customer, onClose, onSave, onRemove}) {
  const {t} = useContext(Language);
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(blank).map(key => [key, customer[key] ?? blank[key]])));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const saveRequest = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  async function submit(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) {
      setError(errorText(failure, t));
      setBusy(false);
    }
  }
  async function saveForm() {
    const changes = Object.fromEntries(Object.entries(form)
      .map(([key, value]) => [key, value.trim()])
      .filter(([key, value]) => !customer.id || value !== (customer[key] ?? blank[key])));
    if (customer.id && !Object.keys(changes).length) {
      onClose();
      return;
    }
    const expected = Object.fromEntries(Object.keys(changes)
      .filter(key => customer.id && key !== "feedback")
      .map(key => [key, customer[key] ?? blank[key]]));
    const body = {...changes, expected};
    const signature = JSON.stringify(body);
    if (saveRequest.current?.signature !== signature) {
      saveRequest.current = {signature, id: crypto.randomUUID()};
    }
    await onSave({...body, request_id: saveRequest.current.id});
  }
  const selected = selectedProducts(form);
  function field(key, label, placeholder, options) {
    const multiline = key === "scenario" || key === "feedback" || key === "plan";
    const props = {name: key, value: form[key], disabled: busy, required: key === "name",
      onChange: event => setForm({...form, [key]: event.target.value})};
    return h("label", {className: multiline ? "full" : ""},
      h("span", null, label),
      options ? h("select", props, options.map(item => h("option", {key: item.id, value: item.id}, t(item.label))))
        : h(multiline ? "textarea" : "input", {...props, placeholder, type: key === "developers" ? "text" : undefined, inputMode: key === "developers" ? "numeric" : undefined, pattern: key === "developers" ? "[0-9]*" : undefined, maxLength: multiline ? 2000 : 120, rows: multiline ? 2 : undefined}));
  }
  return h("dialog", {ref: dialog, onCancel: event => {event.preventDefault(); if (!busy) onClose();},
    "aria-labelledby": "editor-title"},
    h("form", {onSubmit: event => {event.preventDefault(); submit(saveForm);}},
      h("header", {className: "editor-head"},
        h("h2", {id: "editor-title"}, customer.id ? t("编辑客户") : t("新增客户")),
        h("button", {className: "icon-button", type: "button", onClick: onClose, disabled: busy, "aria-label": t("关闭")}, icon("close"))),
      h("div", {className: "fields"},
        field("name", t("客户名称 *"), t("例如：某某科技有限公司")),
        field("status", t("推进阶段"), "", stages),
        h("fieldset", {className: "product-picker"},
          h("legend", null, t("关注产品")),
          Object.entries(products).map(([id, label]) => h("label", {key: id},
            h("input", {type: "checkbox", checked: selected.includes(id), disabled: busy,
              onChange: event => {
                const next = event.target.checked ? [...selected, id] : selected.filter(item => item !== id);
                setForm({...form, product: next.filter(Boolean).join(",")});
              }}), t(label)))),
        ...["sa", "bd", "developers", "tools"].map(key => h(React.Fragment, {key}, field(key, t(profileLabels[key]), ""))),
        selected.includes("code") && field("voucher", t("码道体验券情况"), t("例如：已发放 10 张，已使用 4 张")),
        field("scenario", t(profileLabels.scenario), ""),
        customer.entries?.length > 0 && h("div", {className: "full"}, h(FeedbackHistory, {entries: customer.entries})),
        field("feedback", t("新增产品体验反馈"), t("保存后追加为一条反馈，自动记录时间")),
        field("plan", t("后续推进计划"), t("记录下一步行动、时间和负责人"))),
      error && h("p", {className: "form-error", role: "alert"}, error),
      confirm && h("p", {className: "form-error", role: "alert"}, t("确认删除「{name}」？此操作无法撤销。", {name: customer.name})),
      h("footer", {className: "editor-actions"},
        customer.id && h("button", {className: "danger", type: "button", disabled: busy,
          onClick: () => confirm ? submit(onRemove) : setConfirm(true)}, confirm ? t("确认删除") : t("删除客户")),
        h("div", {className: "editor-right"},
          h("button", {className: "secondary", type: "button", disabled: busy,
            onClick: confirm ? () => setConfirm(false) : onClose}, t("取消")),
          !confirm && h("button", {className: "primary", disabled: busy || !form.product}, busy ? t("保存中…") : t("保存客户"))))));
}
function App() {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem("board-language") === "en" ? "en" : "zh-CN"; }
    catch { return "zh-CN"; }
  });
  const [exporting, setExporting] = useState(false);
  const t = (message, values = {}) => translate(language, message, values);
  useEffect(() => {
    try { localStorage.setItem("board-language", language); }
    catch { /* Language selection still applies while the page is open. */ }
    document.documentElement.lang = language;
    document.title = t("云拓") + " · " + t("客户推进工作台");
    setNotice(null);
  }, [language]);
  async function exportCustomers() {
    setExporting(true);
    try {
      const allCustomers = await request();
      const url = URL.createObjectURL(new Blob([customerCsv(allCustomers, t)], {type: "text/csv;charset=utf-8"}));
      const link = document.createElement("a");
      link.href = url;
      link.download = "customers-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setNotice({text: t("客户导出失败，请重试"), error: true});
    } finally {
      setExporting(false);
    }
  }
  const [customers, setCustomers] = useState([]);
  const [load, setLoad] = useState("loading");
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState("all");
  const [editor, setEditor] = useState(null);
  const [hover, setHover] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState(null);
  const dragged = useRef(null);
  const moving = useRef(false);

  async function refresh() {
    setLoad("loading");
    try { setCustomers(await request()); setLoad("ready"); }
    catch { setLoad("error"); }
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!notice || notice.error) return undefined;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  const count = key => customers.filter(customer => selectedProducts(customer).includes(key)).length;
  const done = customers.filter(customer => customer.status === "done").length;
  const search = query.trim().toLowerCase();
  const visible = customers.filter(customer => (product === "all" || selectedProducts(customer).includes(product))
    && [customer.name, ...Object.keys(profileLabels).map(key => customer[key]), selectedProducts(customer).includes("code") ? customer.voucher : "", ...(customer.entries || []).map(entry => entry.body), customer.plan]
      .some(value => (value || "").toLowerCase().includes(search)));
  function replace(customer) {
    setCustomers(previous => [customer, ...previous.filter(item => item.id !== customer.id)]);
  }
  async function drop(event, status) {
    event.preventDefault();
    const customer = dragged.current;
    dragged.current = null;
    setHover(null);
    if (!customer || customer.status === status || moving.current) return;
    moving.current = true;
    setPending({id: customer.id, status});
    setNotice(null);
    try {
      replace(await request("PATCH", customer.id, {status, expected: {status: customer.status}}));
      setNotice({text: t("已移至「{stage}」", {stage: t(stages.find(stage => stage.id === status).label)})});
    } catch (error) {
      if (error.status === 409) await refresh();
      setNotice({text: t("状态保存失败。请重试。") + " " + errorText(error, t), error: true});
    } finally {
      setPending(null);
      moving.current = false;
    }
  }
  async function save(form) {
    try {
      replace(await request(editor.id ? "PATCH" : "POST", editor.id, form));
    } catch (error) {
      if (error.status === 409) await refresh();
      throw error;
    }
    setEditor(null);
    setNotice({text: t("客户资料已保存")});
  }
  async function remove() {
    await request("DELETE", editor.id);
    setCustomers(previous => previous.filter(item => item.id !== editor.id));
    setEditor(null);
    setNotice({text: t("客户已删除")});
  }
  return h(Language.Provider, {value: {t, locale: language}},
    h("header", {className: "topbar"},
      h("div", {className: "top-inner"},
        h("div", {className: "brand"}, h("span", {className: "logo"}, icon("cloud", 23)),
          h("div", null, h("strong", null, t("云拓")), h("small", null, t("客户推进工作台")))),
        h("span", {className: "active-nav"}, icon("board", 16), t("客户看板")),
        h("div", {className: "top-actions"},
          h("span", {className: "local"}, h("i"), t("本地工作区")),
          h("select", {className: "language", "aria-label": t("语言"), value: language,
            onChange: event => setLanguage(event.target.value)},
            h("option", {value: "zh-CN", lang: "zh-CN"}, "中文"),
            h("option", {value: "en", lang: "en"}, "English"))))),
    h("main", null,
      h("section", {className: "hero"},
        h("div", {className: "hero-content"},
          h("div", {className: "hero-tag"}, icon("cloud", 15), t("华为云 · 产品推广")),
          h("h1", null, t("客户推进看板")),
          h("p", null, t("跟踪码道与 MaaS 的客户进展、体验反馈与下一步计划。"))),
        h("button", {className: "primary hero-button", onClick: () => setEditor({...blank}), disabled: load !== "ready"}, icon("plus"), t("新增客户"))),
      h("div", {className: "metrics", "aria-label": t("全部客户统计")},
        h(Metric, {label: t("客户总数"), count: load === "ready" ? customers.length : "—", symbol: "users", color: "blue", detail: t("全部推进阶段")}),
        h(Metric, {label: t("码道客户"), count: load === "ready" ? count("code") : "—", symbol: "code", color: "violet", detail: t("华为云码道")}),
        h(Metric, {label: t("MaaS 客户"), count: load === "ready" ? count("maas") : "—", symbol: "layers", color: "amber", detail: t("模型即服务")}),
        h(Metric, {label: t("已商用"), count: load === "ready" ? done : "—", symbol: "check", color: "green",
          detail: load === "ready" && customers.length ? t("占全部客户 {percent}%", {percent: Math.round(done / customers.length * 100)}) : t("完成推进的客户")})),
      h("section", {className: "workspace", "aria-labelledby": "board-title"},
        h("div", {className: "toolbar"},
          h("div", null, h("h2", {id: "board-title"}, t("推进阶段")),
            h("p", null, icon("grip", 14), t("拖拽客户卡片，松手后自动保存状态"))),
          h("div", {className: "filters"},
            h("button", {className: "secondary export-button", disabled: load !== "ready" || exporting,
              onClick: exportCustomers}, exporting ? t("正在导出…") : t("导出所有客户")),
            h("label", {className: "search"}, icon("search", 17),
              h("input", {type: "search", placeholder: t("搜索客户…"), "aria-label": t("搜索客户"), value: query,
                onChange: event => setQuery(event.target.value)})),
            h("div", {className: "segments", role: "group", "aria-label": t("按产品筛选")},
              Object.entries({all: "全部", ...products}).map(([id, label]) => h("button", {key: id,
                "aria-pressed": product === id, onClick: () => setProduct(id)}, t(label)))))),
        load === "loading" && h("p", {className: "load-state", role: "status"}, t("正在读取客户数据…")),
        load === "error" && h("div", {className: "load-state", role: "alert"}, t("客户数据读取失败。") + " ",
          h("button", {className: "secondary", onClick: refresh}, t("重试"))),
        load === "ready" && h("div", {className: "board"},
          stages.map(stage => {
            const items = visible.filter(customer =>
              (pending?.id === customer.id ? pending.status : customer.status) === stage.id);
            const filtered = product !== "all" || search;
            return h("section", {key: stage.id, className: "lane " + stage.color + (hover === stage.id ? " over" : ""),
              onDragOver: event => {
                if (!dragged.current || moving.current) return;
                event.preventDefault(); event.dataTransfer.dropEffect = "move"; setHover(stage.id);
              },
              onDragLeave: event => { if (!event.currentTarget.contains(event.relatedTarget)) setHover(null); },
              onDrop: event => drop(event, stage.id)},
              h("header", {className: "lane-head"}, h("i"), h("h3", null, t(stage.label)),
                h("span", {className: "count"}, items.length),
                h("button", {className: "icon-button lane-add", onClick: () => setEditor({...blank, status: stage.id, product: product === "all" ? "code" : product}),
                  "aria-label": t("在{stage}新增客户", {stage: t(stage.label)})}, icon("plus", 17))),
              h("div", {className: "lane-body"}, items.length ? items.map(customer =>
                h(CustomerCard, {key: customer.id, customer, busy: pending?.id === customer.id,
                  onEdit: () => setEditor(customer),
                  onDrag: event => {
                    if (moving.current) { event.preventDefault(); return; }
                    dragged.current = customer;
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", String(customer.id));
                  },
                  onEnd: () => { dragged.current = null; setHover(null); }}))
                : h("div", {className: "empty"}, icon("inbox", 23),
                  h("span", null, filtered ? t("无匹配客户") : t("暂无客户")))));
          }))),
      h("footer", {className: "main-foot"},
        h("span", null, load === "ready" ? t("显示 {visible} / {total} 位客户", {visible: visible.length, total: customers.length}) : ""),
        h("span", null, pending ? t("正在保存状态…") : load === "ready" ? t("数据保存在本机") : ""))),
    editor && h(Editor, {customer: editor, onClose: () => setEditor(null), onSave: save, onRemove: remove}),
    notice && h("div", {className: "toast" + (notice.error ? " error" : ""), role: notice.error ? "alert" : "status"},
      !notice.error && icon("check", 18), notice.text,
      h("button", {className: "icon-button", onClick: () => setNotice(null), "aria-label": t("关闭提示")}, icon("close", 15))));
}

ReactDOM.createRoot(document.getElementById("root")).render(h(App));

