// Photoshop Script: Year-End Collage Filler
// Compatibility: Adobe Photoshop 2024 (v27.3.0)
// Templates: "New EOY Slide Size-{5,8,10}.psd" (2160x3840)
//
// Slots are top-level shape layers whose name starts with "Ellipse".
// Each photo is placed as a smart object directly above its slot, clipped to
// it, and scaled to cover the slot. Slots are filled in reading order (top to
// bottom, then left to right). filler.py is the headless equivalent.

var FIT_MODE = "cover"; // "cover" fills the slot; "contain" fits inside it
var CONTAIN_MARGIN = 0.80; // safety margin for "contain"
var SLOT_NAME_RE = /^Ellipse\b/;

function main() {
    var inputDir = Folder.selectDialog("Select folder with animal images");
    var sourceTmpl = File.openDialog("Select your PSD template");
    var outputDir = Folder.selectDialog("Select output folder");

    if (!inputDir || !sourceTmpl || !outputDir) return;
    if (!inputDir.exists) { alert("Input folder not found!"); return; }
    if (!sourceTmpl.exists) { alert("Template PSD not found!"); return; }
    if (!outputDir.exists) { outputDir.create(); }

    var tempDoc = open(sourceTmpl);
    var slotCount = findSlots(tempDoc).length;
    tempDoc.close(SaveOptions.DONOTSAVECHANGES);

    if (slotCount === 0) {
        alert("No 'Ellipse' shape layers were found in your template.");
        return;
    }

    var fileList = inputDir.getFiles(/\.(jpe?g|png|tiff?|psd)$/i);
    fileList.sort(function (a, b) {
        var x = decodeURI(a.name).toLowerCase(), y = decodeURI(b.name).toLowerCase();
        return x < y ? -1 : (x > y ? 1 : 0);
    });

    var groupCounter = 1;
    for (var j = 0; j < fileList.length; j += slotCount) {
        var doc = open(sourceTmpl);
        var slots = findSlots(doc);

        for (var m = 0; m < slots.length && j + m < fileList.length; m++) {
            var imageLayer = placeSmartObject(fileList[j + m]);
            imageLayer.move(slots[m], ElementPlacement.PLACEBEFORE);
            imageLayer.grouped = true; // clip to the slot below
            fitToSlot(imageLayer, slots[m]);
        }

        savePNG(new File(outputDir + "/Animal_Set_" + groupCounter + ".png"));
        doc.close(SaveOptions.DONOTSAVECHANGES);
        groupCounter++;
    }

    alert("Batch Complete! Generated " + (groupCounter - 1) + " images.");
}

// Bounds without layer effects (the slots carry an outer glow).
function boxOf(lyr) {
    var b = lyr.boundsNoEffects || lyr.bounds;
    var l = b[0].as("px"), t = b[1].as("px"), r = b[2].as("px"), btm = b[3].as("px");
    return { left: l, top: t, w: r - l, h: btm - t, cx: (l + r) / 2, cy: (t + btm) / 2 };
}

function findSlots(doc) {
    var found = [];
    for (var i = 0; i < doc.layers.length; i++) {
        var lyr = doc.layers[i];
        if (lyr.typename === "ArtLayer" && SLOT_NAME_RE.test(lyr.name)) {
            found.push({ layer: lyr, box: boxOf(lyr) });
        }
    }
    return sortReadingOrder(found);
}

// Rows: slot centers within half a slot height of the row's first slot.
function sortReadingOrder(slots) {
    slots.sort(function (a, b) { return a.box.cy - b.box.cy; });
    var ordered = [];
    while (slots.length) {
        var first = slots[0].box, row = [], rest = [];
        for (var i = 0; i < slots.length; i++) {
            if (Math.abs(slots[i].box.cy - first.cy) <= first.h / 2) row.push(slots[i]);
            else rest.push(slots[i]);
        }
        row.sort(function (a, b) { return a.box.cx - b.box.cx; });
        for (var k = 0; k < row.length; k++) ordered.push(row[k].layer);
        slots = rest;
    }
    return ordered;
}

function fitToSlot(imgLyr, slotLyr) {
    var s = boxOf(slotLyr);
    var im = boxOf(imgLyr);

    var scaleX = s.w / im.w, scaleY = s.h / im.h;
    var scale = FIT_MODE === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY) * CONTAIN_MARGIN;
    imgLyr.resize(scale * 100, scale * 100, AnchorPosition.MIDDLECENTER);

    var n = boxOf(imgLyr);
    imgLyr.translate(s.cx - n.cx, s.cy - n.cy);
}

function placeSmartObject(file) {
    var desc = new ActionDescriptor();
    desc.putPath(charIDToTypeID("null"), new File(file));
    executeAction(charIDToTypeID("Plc "), desc, DialogModes.NO);
    return app.activeDocument.activeLayer;
}

function savePNG(saveFile) {
    var pngOpts = new PNGSaveOptions();
    pngOpts.compression = 9;
    pngOpts.interlaced = false;
    app.activeDocument.saveAs(saveFile, pngOpts, true, Extension.LOWERCASE);
}

main();
