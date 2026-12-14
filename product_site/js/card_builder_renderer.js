"use strict";

//#region Marbled Background

class MarbledBackground {
    constructor(width, height) {
        this.svg = this.append(null, `svg`, {width, height, viewBox: `0 0 ${width} ${height}`});
        const definitions = this.append(this.svg, `defs`);
        const filter = this.append(definitions, `filter`, {
            id: `marbling`, x: 0, y: 0, width: `100%`, height: `100%`,
            "color-interpolation-filters": `sRGB`,
        });
        this.append(filter, `feTurbulence`, {type: `fractalNoise`, baseFrequency: `.013 .044`, numOctaves: 3, seed: 31, result: `texture`});
        this.append(filter, `feTurbulence`, {type: `fractalNoise`, baseFrequency: `.007 .012`, numOctaves: 2, seed: 7, result: `flow`});
        this.append(filter, `feDisplacementMap`, {in: `texture`, in2: `flow`, scale: 42, xChannelSelector: `R`, yChannelSelector: `G`, result: `marble`});
        this.append(filter, `feColorMatrix`, {in: `marble`, values: `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .63 0 0 0 -.25`, result: `light`});
        this.append(filter, `feColorMatrix`, {in: `marble`, values: `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -.70 0 0 0 .38`, result: `shadow`});
        const merge = this.append(filter, `feMerge`, {result: `marbling-tones`});
        this.append(merge, `feMergeNode`, {in: `shadow`});
        this.append(merge, `feMergeNode`, {in: `light`});
        const scale = this.append(filter, `feComponentTransfer`, {in: `marbling-tones`, result: `scaled-tones`});
        this.noiseScale = this.append(scale, `feFuncA`, {type: `linear`});
        const transfer = this.append(filter, `feComponentTransfer`, {in: `scaled-tones`});
        this.opacityCurve = this.append(transfer, `feFuncA`, {type: `gamma`, amplitude: 1, offset: 0});

        const wash = this.append(definitions, `linearGradient`, {id: `tonal-wash`, x2: `.85`, y2: 1});
        this.append(wash, `stop`, {"stop-color": `#fff`, "stop-opacity": `.055`});
        this.append(wash, `stop`, {offset: `.56`, "stop-color": `#fff`, "stop-opacity": 0});
        this.append(wash, `stop`, {offset: 1, "stop-color": `#000`, "stop-opacity": `.05`});
        this.base = this.append(this.svg, `rect`, {width, height});
        this.append(this.svg, `rect`, {width, height, fill: `url(#tonal-wash)`});
        this.append(this.svg, `rect`, {
            x: -350, y: -350, width: width + 700, height: height + 700,
            transform: `rotate(-24 ${width / 2} ${height / 2})`, filter: `url(#marbling)`, opacity: .35,
        });

        const edge = 24;
        this.frame = this.append(this.svg, `path`, {
            "fill-rule": `evenodd`,
            d: `M0 0H${width}V${height}H0Z M${edge} ${edge}H${width - edge}V${height - edge}H${edge}Z`,
        });
    }

    append = (parent, tag, attributes = {}) => {
        const node = document.createElementNS(`http://www.w3.org/2000/svg`, tag);
        for (const [name, value] of Object.entries(attributes)) {
            node.setAttribute(name, value);
        }

        if (parent)
            parent.append(node);

        return node;
    }

    imageSource = (color, exponent, {add = 0, multiplier = 1, frameColor = `none`} = {}) => {
        this.base.setAttribute(`fill`, color);
        this.frame.setAttribute(`fill`, frameColor);
        this.noiseScale.setAttribute(`slope`, multiplier);
        this.noiseScale.setAttribute(`intercept`, add * multiplier);
        this.opacityCurve.setAttribute(`exponent`, exponent);

        return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(this.svg))}`;
    }
}

//#endregion

//#region Card Data

const BuilderFrames = {
    Technology: "#385a78",
    Magic: "#563e72",
    Biology: "#397454",
    Spirit: "#ceb97e",
    Discipline: "#9a543b",
    Neutral: "#59636a",
};
const BuilderFrameStyles = {"Full-width art": 24, "Inset art": 48};
const BuilderAffinities = {
    T: ["Technology", "#a5bace"],
    M: ["Magic", "#baadcd"],
    B: ["Biology", "#a7bca6"],
    S: ["Spirit", "#e1d09a"],
    D: ["Discipline", "#cfa496"],
};
const BuilderStatNames = [
    ["attack", "atk", "#e6ab9c"],
    ["health", "hp", "#c3dbb0"],
    ["movement", "move", "#ead3a0"],
    ["range", "range", "#bfd7e9"],
];
const BuilderRuleColors = {deplete: "#d7b2a2", los: "#afc5cf", shield: "#a8c6bf", ready: "#b8c6a3", pay: "#dfc999", deploy: "#cdbed7"};
const BuilderCardTypes = ["Unit", "Tactician", "Action", "Tactic", "Relic", "Site", "Resource", "Token"];

function cardNumber(value, label) {
    if (value === undefined || value === null || value === "")
        return null;

    const number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > 999)
        throw new Error(label + " must be a whole number from 0 to 999.");

    return number;
}

class BuilderCard {
    constructor(source) {
        this.name = String(source.name ?? "").trim();
        this.type = String(source.type ?? "").trim();
        if (this.type === "Action" && source.timing === "Fast")
            this.type = "Tactic";

        this.subtype = String(source.subtype ?? source.subtypes?.join(" · ") ?? source.token_kind ?? "").trim();
        const affinityStyle = BuilderAffinities[source.primary_faction || source.factions?.[0]]?.[0];
        this.frame = source.frame || affinityStyle || "Neutral";
        this.style = source.style || "Full-width art";
        this.cost = ["Tactician", "Resource", "Token"].includes(this.type) ? null : cardNumber(source.cost, "Play cost");
        this.affinity = [];
        this.stats = [];
        this.rules = source.rules ?? source.rules_text ?? "";
        if (Array.isArray(this.rules))
            this.rules = this.rules.join("\n");

        if (!this.name || this.name.length > 100)
            throw new Error("Enter a card name of 1–100 characters.");

        if (!BuilderCardTypes.includes(this.type))
            throw new Error("Choose a valid card type.");

        if (!Object.hasOwn(BuilderFrames, this.frame))
            throw new Error("Choose a valid frame color.");

        if (!Object.hasOwn(BuilderFrameStyles, this.style))
            throw new Error("Choose a valid frame style.");

        if (typeof this.rules !== "string")
            throw new Error("Rules must be text or a list of paragraphs.");

        const requirement = source.affinity || {};
        for (const [key, raw] of Object.entries(requirement)) {
            if (!Object.hasOwn(BuilderAffinities, key))
                throw new Error("Affinity keys must be T, M, B, S, or D.");

            const amount = cardNumber(raw, BuilderAffinities[key][0]);
            if (amount)
                this.affinity.push([key, amount]);
        }

        if (this.type === "Resource" && Array.isArray(source.resource_types)) {
            this.affinity = [];
            for (const key of new Set(source.resource_types)) {
                if (!Object.hasOwn(BuilderAffinities, key))
                    throw new Error("Resource types must be T, M, B, S, or D.");

                this.affinity.push([key, 1]);
            }
        }

        for (const [key, short, color] of BuilderStatNames) {
            if (this.type === "Site" && key !== "health")
                continue;

            const amount = cardNumber(source.stats?.[key] ?? source.stats?.[short], key);
            if (amount !== null)
                this.stats.push([key, amount, color]);
        }
    }
}

//#endregion

//#region Drawing

class BuilderRenderer {
    constructor() {
        this.width = 750;
        this.height = 1050;
        this.marbling = new MarbledBackground(this.width, this.height);
        this.backgrounds = new Map();
        this.sheets = {};
    }

    load = async () => {
        for (const [key, sheet] of Object.entries(BuilderSymbols)) {
            const image = new Image();
            image.src = sheet.url;
            await image.decode();
            this.sheets[key] = image;
        }
    }

    background = frame => {
        if (!this.backgrounds.has(frame)) {
            const image = new Image();
            image.src = this.marbling.imageSource(BuilderFrames[frame], 1.25, {frameColor: "#000000"});
            this.backgrounds.set(frame, image.decode().then(() => image));
        }

        return this.backgrounds.get(frame);
    }

    rect = (ctx, x, y, width, height, radius, fill, stroke) => {
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, radius);
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.stroke();
        }
    }

    glyph = (ctx, sheet, key, x, y, size) => {
        const [sx, sy, sw, sh] = BuilderSymbols[sheet].boxes[key];
        const scale = size / Math.max(sw, sh);
        const width = sw * scale;
        const height = sh * scale;
        ctx.drawImage(this.sheets[sheet], sx, sy, sw, sh, x + (size - width) / 2, y + (size - height) / 2, width, height);
    }

    badge = (ctx, sheet, key, x, y, size, fill) => {
        this.rect(ctx, x, y, size, size, size / 2, fill);
        this.glyph(ctx, sheet, key, x + size * .125, y + size * .125, size * .75);
    }

    drawThreshold = (ctx, key, amount, x, baseline, size) => {
        let start = x;
        if (amount > 10) {
            ctx.save();
            ctx.font = "bold " + size + "px Arial";
            const label = amount + "x";
            ctx.fillText(label, start, baseline);
            start += ctx.measureText(label).width + 5;
            ctx.restore();
        }

        const count = amount > 10 ? 1 : amount;
        for (let i = 0; i < count; i++) {
            this.badge(ctx, "affinity", key, start, baseline - size * .83, size, BuilderAffinities[key][1]);
            start += size + 2;
        }

        return start;
    }

    rulesLines = (ctx, value, size) => {
        ctx.font = size + "px Arial";
        const lines = [];
        for (const paragraph of value.split(/\r?\n/)) {
            let tokens = [];
            let width = 0;
            for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
                const affinity = /^\{(?:(\d+)x)?([TMBSD])\}$/.exec(word);
                const action = /^\{([a-z]+)\}$/.exec(word);
                let token = {word, width: ctx.measureText(word).width};
                if (affinity) {
                    const amount = Number(affinity[1] || 1);
                    const multiplier = amount > 10 ? ctx.measureText(amount + "x").width + 8 : 0;
                    token = {affinity: affinity[2], amount, width: multiplier + (amount > 10 ? 1 : amount) * (size + 2)};
                }
                else if (action && Object.hasOwn(BuilderRuleColors, action[1])) {
                    token = {action: action[1], width: size};
                }

                const space = tokens.length && !(token.affinity && tokens.at(-1).affinity) ? ctx.measureText(" ").width : 0;
                if (width + space + token.width > 620 && tokens.length) {
                    lines.push(tokens);
                    tokens = [];
                    width = 0;
                }

                token.x = width + (tokens.length ? space : 0);
                width = token.x + token.width;
                tokens.push(token);
            }

            lines.push(tokens);
        }

        return lines;
    }

    drawRules = (ctx, value) => {
        for (const size of [27, 25, 23, 21, 19]) {
            const lines = this.rulesLines(ctx, value, size);
            const leading = size * 1.15;
            if (lines.length * leading > 236)
                continue;

            ctx.fillStyle = "#202527";
            let baseline = 755 + size;
            for (const line of lines) {
                for (const token of line) {
                    const x = 65 + token.x;
                    if (token.affinity) {
                        ctx.fillStyle = "#202527";
                        this.drawThreshold(ctx, token.affinity, token.amount, x, baseline, size);
                    }
                    else if (token.action) {
                        this.badge(ctx, "rules", token.action, x, baseline - size * .83, size, BuilderRuleColors[token.action]);
                    }
                    else {
                        ctx.fillStyle = "#202527";
                        ctx.fillText(token.word, x, baseline, 620);
                    }
                }

                baseline += leading;
            }

            return true;
        }

        ctx.font = "24px Arial";
        ctx.fillStyle = "#8a332b";
        ctx.fillText("Rules text is too long for this frame.", 65, 786);

        return false;
    }

    draw = async (canvas, card, artwork) => {
        const background = await this.background(card.frame);
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, this.width, this.height);
        ctx.drawImage(background, 0, 0);
        this.rect(ctx, 42, 42, 666, 74, 10, "#243b50", "#7590a5");
        ctx.fillStyle = "#f3ecdd";
        ctx.font = "bold 29px Georgia";
        ctx.fillText(card.name, 61, 89, card.cost === null ? 625 : 525);
        if (card.cost !== null) {
            ctx.lineWidth = 3;
            this.rect(ctx, 604, 33, 98, 98, 49, "#eee7d6", "#1a2c3a");
            ctx.lineWidth = 1;
            ctx.font = "bold 53px Arial";
            ctx.fillStyle = "#172027";
            ctx.textAlign = "center";
            ctx.fillText(card.cost, 653, 101, 77);
            ctx.textAlign = "left";
        }

        const artInset = BuilderFrameStyles[card.style];
        const artWidth = this.width - artInset * 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(artInset, 134, artWidth, 525);
        ctx.clip();
        if (artwork) {
            const scale = Math.max(artWidth / artwork.naturalWidth, 525 / artwork.naturalHeight);
            const width = artwork.naturalWidth * scale;
            ctx.drawImage(artwork, artInset + (artWidth - width) / 2, 134, width, artwork.naturalHeight * scale);
        }
        else {
            ctx.fillStyle = "#1a2935";
            ctx.fillRect(artInset, 134, artWidth, 525);
            ctx.textAlign = "center";
            ctx.fillStyle = "#bfced9";
            ctx.font = "23px Arial";
            ctx.fillText("Choose artwork", 375, 388);
        }

        ctx.restore();
        if (card.style === "Inset art") {
            ctx.strokeStyle = "#7590a5";
            ctx.lineWidth = 2;
            ctx.strokeRect(artInset, 134, artWidth, 525);
            ctx.lineWidth = 1;
        }

        ctx.fillStyle = "#f3ecdd";
        const slots = card.affinity.reduce((sum, [, amount]) => sum + (amount > 10 ? 3 : amount), 0);
        const size = Math.min(42, 545 / Math.max(1, slots) - 2);
        let x = 61;
        for (const [key, amount] of card.affinity) {
            ctx.fillStyle = "#f3ecdd";
            x = this.drawThreshold(ctx, key, amount, x, 135 + size * .33, size) + 7;
        }

        const statShift = artInset - 24;
        let statY = 142;
        for (const [key, number, color] of card.stats) {
            ctx.save();
            ctx.globalAlpha = .7;
            this.rect(ctx, 613 - statShift, statY, 105, 48, 24, color);
            ctx.restore();
            this.glyph(ctx, "stat", key, 623 - statShift, statY + 8, 32);
            ctx.fillStyle = "#151b20";
            ctx.font = "bold 30px Arial";
            ctx.textAlign = "center";
            ctx.fillText(number, 685 - statShift, statY + 34, 49);
            ctx.textAlign = "left";
            statY += 54;
        }

        this.rect(ctx, 42, 673, 666, 56, 10, "#263e53", "#7590a5");
        ctx.fillStyle = "#f3ecdd";
        ctx.font = "bold 24px Arial";
        ctx.fillText(card.type, 64, 710);
        if (card.subtype) {
            const width = ctx.measureText(card.type).width;
            ctx.fillStyle = "#afc1cc";
            ctx.font = "24px Arial";
            ctx.fillText(" · " + card.subtype, 64 + width, 710, 621 - width);
        }

        this.rect(ctx, 42, 736, 666, 271, 10, "#ece5d6");

        return this.drawRules(ctx, card.rules);
    }
}

function loadBuilderArtwork(file) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;

    return image.decode().then(() => image, () => {
        throw new Error("Could not read artwork: " + file.name);
    }).finally(() => URL.revokeObjectURL(url));
}

function builderPng(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob)
                resolve(blob);
            else
                reject(new Error("Could not export the card PNG."));
        }, "image/png");
    });
}

function builderFilename(name) {
    return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 75) || "card";
}

function builderDownload(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

//#endregion