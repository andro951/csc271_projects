"use strict";

//#region Page Elements

const builderColors = {page: "#151f28", panel: "#202e39", border: "#445867", text: "#f4ebda", muted: "#c1cdd4", accent: "#e0ba77"};
const builderInputStyle = {
    minWidth: "0", width: "100%", font: "inherit", padding: "8px 10px", borderRadius: "5px",
    color: builderColors.text, background: "#14212b", border: "1px solid " + builderColors.border, colorScheme: "dark",
};

function builderElement(tag, text = "", styles = {}) {
    const element = document.createElement(tag);
    element.textContent = text;
    Object.assign(element.style, styles);

    return element;
}

function builderHeading(tag, text) {
    return builderElement(tag, text, {margin: "0", color: builderColors.text, font: tag === "h1" ? "bold clamp(30px, 5vw, 46px) Georgia" : "bold 20px system-ui"});
}

function builderParagraph(text) {
    return builderElement("p", text, {margin: "0", color: builderColors.muted, font: "14px/1.5 system-ui"});
}

function builderField(label, name, tag = "input", attributes = {}) {
    const row = builderElement("label", "", {display: "grid", gap: "4px", minWidth: "0"});
    const caption = builderElement("span", label, {fontSize: "13px", fontWeight: "600"});
    const control = builderElement(tag, "", builderInputStyle);
    control.name = name;
    control.id = "builder-" + name;
    Object.assign(control, attributes);
    row.htmlFor = control.id;
    row.append(caption, control);

    return row;
}

function builderSelect(label, name, values) {
    const row = builderField(label, name, "select");
    const control = row.querySelector("select");
    for (const value of values) {
        control.append(new Option(value, value));
    }

    return row;
}

function builderColumns(items) {
    const row = builderElement("div", "", {
        display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(min(125px, 100%), 1fr))",
    });
    row.append(...items);

    return row;
}

function builderButton(text, primary = false) {
    const button = builderElement("button", text, {
        font: "600 14px system-ui", padding: "9px 13px", cursor: "pointer", borderRadius: "6px",
        border: "1px solid " + builderColors.border, color: primary ? "#271c10" : builderColors.text,
        background: primary ? builderColors.accent : "#2c4050",
    });
    button.type = "button";

    return button;
}

class BuilderSession {
    constructor() {
        this.artwork = null;
        this.artworkFile = null;
        this.entries = [];
        this.folderRevision = 0;
        this.previewRevision = 0;
        this.mode = "single";
        this.batchExporting = false;
    }
}

//#endregion

//#region Builder Layout

const session = new BuilderSession();
const renderer = new BuilderRenderer();
const rendererReady = renderer.load();

Object.assign(document.body.style, {
    margin: "0", background: builderColors.page, color: builderColors.text, font: "15px system-ui, sans-serif",
});
const main = builderElement("main", "", {maxWidth: "1080px", margin: "0 auto", padding: "22px clamp(12px, 4vw, 38px) 36px"});
const nav = builderElement("nav", "", {display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px 18px", marginBottom: "22px"});
nav.setAttribute("aria-label", "Site navigation");
const home = builderElement("a");
home.href = "mtg-proxy-main.html";
const logo = builderElement("img", "", {display: "block", width: "110px", height: "auto"});
logo.src = "images/logo.webp";
logo.alt = "Bulk Proxy Forge home";
home.append(logo);
nav.append(home);
for (const [label, url] of [["Add New Deck", "add-new-mtg-proxy-deck.html"], ["Help", "mtg-proxy-card-help.html"]]) {
    const link = builderElement("a", label);
    link.href = url;
    nav.append(link);
}

const layout = builderElement("div", "", {display: "grid", gap: "16px", alignItems: "start", marginTop: "17px"});
const options = builderElement("div", "", {display: "grid", gap: "16px", minWidth: "0"});
const panel = {
    display: "grid", gap: "12px", minWidth: "0", padding: "clamp(12px, 2.4vw, 20px)",
    border: "1px solid " + builderColors.border, borderRadius: "10px", background: builderColors.panel,
};
const form = builderElement("form", "", panel);
form.noValidate = true;
const initialCard = BuilderExample.cards[0];
const nameField = builderField("Card name", "name", "input", {required: true, maxLength: 100, value: initialCard.name});
const nameInput = nameField.querySelector("input");
const nameMessage = builderParagraph("");
nameMessage.id = "builder-name-feedback";
nameMessage.hidden = true;
nameInput.setAttribute("aria-describedby", nameMessage.id);
const typeField = builderSelect("Card type", "type", BuilderCardTypes);
const frameField = builderSelect("Frame color", "frame", Object.keys(BuilderFrames));
const styleField = builderSelect("Frame style", "style", Object.keys(BuilderFrameStyles));
const subtypeField = builderField("Subtype", "subtype", "input", {maxLength: 60, value: initialCard.subtype});
const costField = builderField("Play cost", "cost", "input", {type: "number", min: 0, max: 999, step: 1, value: initialCard.cost});
const affinityField = builderField("Affinity", "affinity", "input", {value: "T1", placeholder: "T2 M1", maxLength: 30});
const affinityHelp = builderParagraph("Use T for Technology, M for Magic, B for Biology, S for Spirit, and D for Discipline. Example: T2 M1.");
affinityHelp.id = "builder-affinity-help";
affinityField.querySelector("input").setAttribute("aria-describedby", affinityHelp.id);
const rulesField = builderField("Rules text", "rules", "textarea", {rows: 4, value: initialCard.rules.join("\n"), maxLength: 3000});
const iconHelp = builderElement("details");
iconHelp.append(
    builderElement("summary", "Rules-text symbols", {cursor: "pointer"}),
    builderParagraph("Use {T}, {M}, {B}, {S}, or {D} on their own. Repeat a symbol or use {15xT}. Other symbols: {deplete}, {los}, {shield}, {ready}, {pay}, and {deploy}."),
);
const artworkField = builderField("Artwork", "artwork", "input", {type: "file", accept: "image/*", required: true});
const statsGroup = builderElement("fieldset", "", {padding: "8px 10px", minWidth: "0", margin: "0", border: "1px solid " + builderColors.border});
statsGroup.append(builderElement("legend", "Stats"));
const statFields = [];
for (const [key] of BuilderStatNames) {
    const label = key[0].toUpperCase() + key.slice(1);
    statFields.push(builderField(label, key, "input", {type: "number", min: 0, max: 999, step: 1, value: initialCard.stats[key]}));
}

const statsRow = builderColumns(statFields);
statsGroup.append(statsRow);
const singleStatus = builderParagraph("");
singleStatus.setAttribute("role", "status");
const singleButton = builderButton("Download card PNG", true);
singleButton.type = "submit";
form.append(
    builderHeading("h2", "Build one card"),
    nameField, nameMessage,
    builderColumns([typeField, subtypeField, costField]),
    builderColumns([styleField, frameField, affinityField]), affinityHelp,
    artworkField, rulesField, iconHelp, statsGroup, singleButton, singleStatus,
);

const batch = builderElement("section", "", panel);
batch.setAttribute("aria-label", "Build a folder of cards");
const folderField = builderField("Card folder", "folder", "input", {type: "file"});
const folderInput = folderField.querySelector("input");
folderInput.setAttribute("webkitdirectory", "");
folderInput.multiple = true;
const batchPreviewField = builderField("Preview a card", "batch-preview", "select");
const batchSelect = batchPreviewField.querySelector("select");
batchPreviewField.hidden = true;
batchPreviewField.style.display = "none";
const batchStatus = builderParagraph("");
batchStatus.setAttribute("role", "status");
const batchButton = builderButton("Download cards ZIP", true);
batchButton.disabled = true;
const sampleButton = builderButton("Download example cards.json");
const batchActions = builderColumns([batchButton, sampleButton]);
batch.append(
    builderHeading("h2", "Build a folder of cards"),
    builderParagraph("Choose a folder containing your images and a cards.json file. The example shows how to link each card to its artwork."),
    folderField, batchPreviewField, batchActions, batchStatus,
);
options.append(form, batch);

const preview = builderElement("section", "", panel);
preview.setAttribute("aria-label", "Card preview");
const previewHeading = builderHeading("h2", "Card preview");
const canvas = builderElement("canvas", "", {
    display: "block", width: "min(100%, 370px)", height: "auto", justifySelf: "center", background: "#0e161d",
});
canvas.width = renderer.width;
canvas.height = renderer.height;
canvas.setAttribute("role", "img");
preview.append(previewHeading, canvas, builderParagraph("PNG output · 750 × 1050 px"));
const desktop = window.matchMedia("(min-width: 800px)");
function layoutBuilder() {
    layout.style.gridTemplateColumns = desktop.matches ? "minmax(0, 1.24fr) minmax(0, 1fr)" : "minmax(0, 1fr)";
    preview.style.position = desktop.matches ? "sticky" : "static";
    preview.style.top = "12px";
    preview.style.gridRow = desktop.matches ? "auto" : "1";
    statsRow.style.gridTemplateColumns = desktop.matches ? "repeat(4, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))";
}
desktop.addEventListener("change", layoutBuilder);
layoutBuilder();
layout.append(options, preview);
main.append(nav, builderHeading("h1", "Tacticians Card Builder"), layout);
document.body.append(main);

//#endregion

//#region Form and Folder Events

function readSingleCard() {
    const fields = Object.fromEntries(new FormData(form));
    const affinity = {};
    for (const item of fields.affinity.trim().split(/[\s,]+/).filter(Boolean)) {
        const match = /^([TMBSD])([0-9]+)$/i.exec(item);
        if (!match)
            throw new Error("Use an affinity code and a number, such as T2 M1.");

        const key = match[1].toUpperCase();
        affinity[key] = (affinity[key] || 0) + Number(match[2]);
    }

    const stats = Object.fromEntries(BuilderStatNames.map(([key]) => [key, fields[key]]));
    return new BuilderCard({...fields, affinity, stats});
}

function validateName(showHelp) {
    const good = Boolean(nameInput.value.trim());
    const invalid = !good && (!showHelp || nameInput.getAttribute("aria-invalid") === "true");
    nameInput.setAttribute("aria-invalid", String(invalid));
    nameInput.style.borderColor = invalid ? "#ee9d91" : builderColors.border;
    nameMessage.style.color = invalid ? "#ffc3b7" : builderColors.muted;
    nameMessage.textContent = invalid ? "Enter a card name." : "Enter the name to print on the card.";
    nameMessage.hidden = good;

    return good;
}

async function refreshBuilderPreview() {
    const revision = ++session.previewRevision;
    try {
        await rendererReady;
        let card;
        let artwork;
        if (session.mode === "batch") {
            const entry = session.entries[Number(batchSelect.value)];
            if (!entry)
                return;

            card = entry.card;
            artwork = await loadBuilderArtwork(entry.file);
        }
        else {
            card = readSingleCard();
            artwork = session.artwork;
        }

        await renderer.background(card.frame);
        if (revision !== session.previewRevision)
            return;

        const fits = await renderer.draw(canvas, card, artwork);
        previewHeading.textContent = "Preview · " + card.name;
        canvas.setAttribute("aria-label", card.name + ", " + card.type + " card preview");
        if (session.mode === "single")
            singleStatus.textContent = fits ? "" : "Shorten the rules text to export this card.";
    }
    catch (error) {
        if (revision !== session.previewRevision)
            return;

        if (session.mode === "single" && !nameInput.value.trim()) {
            singleStatus.textContent = "";

            return;
        }

        const feedback = session.mode === "single" ? singleStatus : batchStatus;
        feedback.textContent = error.message;
    }
}

function updateSingleFields() {
    const type = form.elements.type.value;
    const canCast = !["Resource", "Tactician", "Token"].includes(type);
    costField.style.display = canCast ? "grid" : "none";
    statsGroup.style.display = ["Unit", "Tactician", "Site", "Token"].includes(type) ? "block" : "none";
    for (const input of statsGroup.querySelectorAll("input")) {
        const available = ["Unit", "Token"].includes(type) || ["Tactician", "Site"].includes(type) && input.name === "health";
        input.disabled = !available;
        input.parentElement.style.display = available ? "grid" : "none";
    }
}

nameInput.addEventListener("focus", () => validateName(true));
nameInput.addEventListener("blur", () => validateName(false));
form.addEventListener("input", event => {
    if (event.target.name === "artwork")
        return;

    if (event.target === nameInput && nameInput.value.trim()) {
        nameMessage.hidden = true;
        nameInput.removeAttribute("aria-invalid");
        nameInput.style.borderColor = builderColors.border;
    }

    session.mode = "single";
    updateSingleFields();
    refreshBuilderPreview();
});
form.elements.artwork.addEventListener("change", async event => {
    const file = event.target.files[0];
    session.artworkFile = file;
    session.artwork = null;
    session.mode = "single";
    if (!file) {
        refreshBuilderPreview();

        return;
    }

    await loadBuilderArtwork(file).then(artwork => {
        if (session.artworkFile !== file)
            return;

        session.artwork = artwork;
        refreshBuilderPreview();
    }, error => {
        if (session.artworkFile === file)
            singleStatus.textContent = error.message;
    });
});
form.addEventListener("submit", async event => {
    event.preventDefault();
    if (singleButton.disabled)
        return;

    if (!validateName(false)) {
        nameInput.focus();

        return;
    }

    if (!session.artwork) {
        singleStatus.textContent = "Choose a valid artwork image before downloading.";
        form.elements.artwork.focus();

        return;
    }

    singleButton.disabled = true;
    if (session.mode === "batch") {
        session.mode = "single";
        refreshBuilderPreview();
    }

    try {
        const card = readSingleCard();
        const target = document.createElement("canvas");
        target.width = renderer.width;
        target.height = renderer.height;
        await rendererReady;
        if (!await renderer.draw(target, card, session.artwork))
            throw new Error("Shorten the rules text before downloading.");

        builderDownload(await builderPng(target), builderFilename(card.name) + ".png");
        singleStatus.textContent = "Card downloaded.";
    }
    catch (error) {
        singleStatus.textContent = error.message;
    }
    finally {
        singleButton.disabled = false;
    }
});

folderInput.addEventListener("change", async () => {
    if (!folderInput.files.length)
        return;

    const revision = ++session.folderRevision;
    batchButton.disabled = true;
    batchPreviewField.style.display = "none";
    batchPreviewField.hidden = true;
    session.entries = [];
    if (session.mode === "batch") {
        session.mode = "single";
        refreshBuilderPreview();
    }

    batchStatus.textContent = "Reading the selected folder…";
    try {
        const entries = await readBuilderFolder(folderInput.files);
        if (revision !== session.folderRevision)
            return;

        session.entries = entries;
        batchSelect.replaceChildren();
        for (const [index, entry] of entries.entries()) {
            batchSelect.append(new Option(entry.card.name, index));
        }

        batchPreviewField.hidden = false;
        batchPreviewField.style.display = "grid";
        batchButton.disabled = false;
        batchStatus.textContent = entries.length === 1 ? "1 card ready." : entries.length + " cards ready.";
        session.mode = "batch";
        refreshBuilderPreview();
    }
    catch (error) {
        if (revision === session.folderRevision)
            batchStatus.textContent = error.message;
    }
});
batchSelect.addEventListener("change", () => {
    session.mode = "batch";
    refreshBuilderPreview();
});
batchButton.addEventListener("click", async () => {
    if (session.batchExporting || !session.entries.length)
        return;

    session.batchExporting = true;
    folderInput.disabled = true;
    batchButton.disabled = true;
    try {
        await rendererReady;
        const zip = await exportBuilderBatch(session.entries, renderer, (index, total, name) => {
            batchStatus.textContent = "Building " + index + " of " + total + " · " + name;
        });
        builderDownload(zip, "tacticians-cards.zip");
        batchStatus.textContent = "Downloaded " + session.entries.length + (session.entries.length === 1 ? " card." : " cards.");
    }
    catch (error) {
        batchStatus.textContent = error.message;
    }
    finally {
        folderInput.disabled = false;
        batchButton.disabled = false;
        session.batchExporting = false;
    }
});
sampleButton.addEventListener("click", () => {
    builderDownload(new Blob([JSON.stringify(BuilderExample, null, 4)], {type: "application/json"}), "cards.json");
});
updateSingleFields();
refreshBuilderPreview();

//#endregion