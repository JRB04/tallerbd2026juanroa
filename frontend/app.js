"use strict";
const base = (window.API_BASE_URL || "").replace(/\/+$/, "");
const endpoint = `${base}/api/v1/product`;
const $ = id => document.getElementById(id);
let editingId = null;
let busy = false;
const formatDate = value => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-CO");
};
function status(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
async function request(path = "", method = "GET", data) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(endpoint + path, {
      method, signal: controller.signal,
      ...(data === undefined ? {} : {headers: {"Content-Type": "application/json"}, body: JSON.stringify(data)})
    });
    if (response.status === 204) return null;
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(typeof body?.message === "string" ? body.message : `Error HTTP ${response.status}`);
    if (body === null) throw new Error("El servidor no devolvió JSON válido.");
    return body;
  } finally { clearTimeout(timer); }
}
function setBusy(value) {
  busy = value;
  document.querySelectorAll("button, #name").forEach(el => { el.disabled = value; });
}
async function run(action) {
  if (busy) return;
  setBusy(true);
  try { await action(); }
  catch (error) { status(`No se pudo completar la operación: ${error.message}. Verifica la URL y el servidor.`, true); }
  finally { setBusy(false); }
}
function resetForm() {
  editingId = null;
  $("product-form").reset();
  $("form-title").textContent = "Agregar producto";
  $("save").textContent = "Agregar";
  $("cancel").hidden = true;
}
function edit(product) {
  editingId = product._id;
  $("name").value = product.name;
  $("form-title").textContent = "Editar producto";
  $("save").textContent = "Guardar cambios";
  $("cancel").hidden = false;
  $("name").focus();
}
function button(label, style, callback) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.className = style;
  element.disabled = busy;
  element.addEventListener("click", callback);
  return element;
}
function showDetails(product) {
  const fields = $("detail-fields");
  fields.replaceChildren();
  for (const [label, value] of [["ID", product._id], ["Nombre", product.name], ["Creación", formatDate(product.createdAt)], ["Actualización", formatDate(product.updatedAt)]]) {
    const dt = document.createElement("dt"); dt.textContent = label;
    const dd = document.createElement("dd"); dd.textContent = value ?? "—";
    fields.append(dt, dd);
  }
  $("details").hidden = false;
}
function render(products) {
  const tbody = $("products");
  tbody.replaceChildren();
  $("count").textContent = `(${products.length})`;
  for (const product of products) {
    const row = document.createElement("tr");
    for (const value of [product.name, formatDate(product.createdAt), formatDate(product.updatedAt)]) {
      const td = document.createElement("td"); td.textContent = value; row.append(td);
    }
    const actions = document.createElement("td"); actions.className = "actions";
    const path = "/" + encodeURIComponent(product._id);
    actions.append(button("Ver", "secondary", () => run(async () => { showDetails(await request(path)); status("Producto consultado."); })),
      button("Editar", "secondary", () => edit(product)),
      button("Eliminar", "danger", () => {
        if (!confirm(`¿Eliminar «${product.name}»?`)) return;
        run(async () => { await request(path, "DELETE"); if (editingId === product._id) resetForm(); $("details").hidden = true; await load("Producto eliminado."); });
      }));
    row.append(actions); tbody.append(row);
  }
}
async function load(message) {
  status("Consultando productos… Si el servidor estaba inactivo, puede tardar.");
  const products = await request();
  if (!Array.isArray(products)) throw new Error("Se esperaba una lista de productos.");
  render(products);
  status(message || (products.length ? "Productos cargados correctamente." : "No hay productos. Agrega el primero."));
}
$("product-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("name").value.trim();
  if (!name) { status("Escribe el nombre del producto.", true); return; }
  run(async () => {
    const updating = editingId !== null;
    await request(updating ? "/" + encodeURIComponent(editingId) : "", updating ? "PUT" : "POST", {name});
    resetForm(); $("details").hidden = true;
    await load(updating ? "Producto actualizado." : "Producto agregado.");
  });
});
$("cancel").addEventListener("click", resetForm);
$("close-details").addEventListener("click", () => { $("details").hidden = true; });
$("reload").addEventListener("click", () => run(() => load()));
run(() => load());
