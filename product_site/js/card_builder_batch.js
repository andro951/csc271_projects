"use strict";

//#region Batch Folder

const BuilderExample = {
    cards: [
        {
            name: "Gilded Pathfinder",
            type: "Unit",
            subtype: "Human",
            frame: "Technology",
            style: "Full-width art",
            image: "pathfinder.jpg",
            cost: 2,
            affinity: {T: 1},
            stats: {attack: 1, health: 4, movement: 3, range: 1},
            rules: ["When deployed: Claim this Unit’s hex or one empty adjacent hex. If this Unit occupies your Claim after resolving, it gains 1 Shield."],
        },
    ],
};

class BuilderBatchEntry {
    constructor(card, file, index) {
        this.card = card;
        this.file = file;
        this.filename = String(index + 1).padStart(3, "0") + "-" + builderFilename(card.name) + ".png";
    }
}

async function readBuilderFolder(files) {
    const paths = new Map();
    const stems = new Map();
    const metadata = [];
    for (const file of files) {
        const relative = file.webkitRelativePath.split("/").slice(1).join("/") || file.name;
        paths.set(relative.toLowerCase(), file);
        if (/\.json$/i.test(file.name))
            metadata.push(file);

        if (/\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name)) {
            const stem = file.name.replace(/\.[^.]+$/, "").toLowerCase();
            if (stems.has(stem)) {
                stems.set(stem, null);
            }
            else {
                stems.set(stem, file);
            }
        }
    }

    const manifest = paths.get("cards.json") || (metadata.length === 1 ? metadata[0] : null);
    if (!manifest)
        throw new Error("Put a cards.json file at the top of the selected folder.");

    const source = await manifest.text().then(text => JSON.parse(text.replace(/^\uFEFF/, ""))).catch(() => {
        throw new Error("The card information file is not valid JSON.");
    });
    const cards = Array.isArray(source) ? source : source?.cards;
    if (!Array.isArray(cards) || !cards.length)
        throw new Error("The card information file needs a nonempty cards array.");

    if (cards.length > 65535)
        throw new Error("This ZIP format supports up to 65,535 cards per folder.");

    const entries = [];
    for (const [index, item] of cards.entries()) {
        if (!item || typeof item !== "object" || Array.isArray(item))
            throw new Error("Card " + (index + 1) + " needs a card object.");

        const card = new BuilderCard(item);
        const path = String(item.image || "").replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
        const file = path ? paths.get(path) : stems.get(String(item.id || item.name).toLowerCase()) || stems.get(builderFilename(item.name));
        if (!file)
            throw new Error("Artwork is missing or ambiguous for “" + card.name + "”. Set its image to the file’s relative path.");

        entries.push(new BuilderBatchEntry(card, file, index));
    }

    return entries;
}

//#endregion

//#region ZIP Export

const BuilderCrc = new Uint32Array(256);
for (let i = 0; i < BuilderCrc.length; i++) {
    let crc = i;
    for (let bit = 0; bit < 8; bit++) {
        crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }

    BuilderCrc[i] = crc;
}

class BuilderZip {
    constructor() {
        this.fileParts = [];
        this.catalog = [];
        this.offset = 0;
        this.catalogSize = 0;
        this.encoder = new TextEncoder();
    }

    add = async (name, blob) => {
        const path = this.encoder.encode(name);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let crc = 0xffffffff;
        for (const byte of bytes) {
            crc = (crc >>> 8) ^ BuilderCrc[(crc ^ byte) & 255];
        }

        crc = (crc ^ 0xffffffff) >>> 0;
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(12, 0x21, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, blob.size, true);
        local.setUint32(22, blob.size, true);
        local.setUint16(26, path.length, true);

        const catalog = new DataView(new ArrayBuffer(46));
        catalog.setUint32(0, 0x02014b50, true);
        catalog.setUint16(4, 20, true);
        catalog.setUint16(6, 20, true);
        catalog.setUint16(14, 0x21, true);
        catalog.setUint32(16, crc, true);
        catalog.setUint32(20, blob.size, true);
        catalog.setUint32(24, blob.size, true);
        catalog.setUint16(28, path.length, true);
        catalog.setUint32(42, this.offset, true);

        this.fileParts.push(local.buffer, path, blob);
        this.catalog.push(catalog.buffer, path);
        this.offset += local.byteLength + path.length + blob.size;
        this.catalogSize += catalog.byteLength + path.length;
        if (this.offset + this.catalogSize + 22 >= 0xffffffff)
            throw new Error("The ZIP is too large. Use a smaller batch.");
    }

    finish = () => {
        const end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true);
        end.setUint16(8, this.catalog.length / 2, true);
        end.setUint16(10, this.catalog.length / 2, true);
        end.setUint32(12, this.catalogSize, true);
        end.setUint32(16, this.offset, true);

        return new Blob([...this.fileParts, ...this.catalog, end.buffer], {type: "application/zip"});
    }
}

async function exportBuilderBatch(entries, renderer, progress) {
    const canvas = document.createElement("canvas");
    canvas.width = renderer.width;
    canvas.height = renderer.height;
    const archive = new BuilderZip();
    for (const [index, entry] of entries.entries()) {
        progress(index + 1, entries.length, entry.card.name);
        const artwork = await loadBuilderArtwork(entry.file);
        if (!await renderer.draw(canvas, entry.card, artwork))
            throw new Error("Rules text is too long on “" + entry.card.name + "”. Shorten it and try again.");

        await archive.add(entry.filename, await builderPng(canvas));
    }

    return archive.finish();
}

//#endregion