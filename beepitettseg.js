// =====================================================================
// GHSL beépített felület (10 m, 2018) összegzése a "darabokra"
// (darab = település közigazgatási határa ∩ CAMS-cella)
// Kimenet: kis CSV-tábla a Drive-ra (nincs raszterexport)
// =====================================================================

// ---------------- 1. BEÁLLÍTÁSOK -------------------------------------
// A darabok rétege: QGIS-ben Intersection (települések x rács), majd feltöltés
// a GEE Assets alá (Assets -> NEW -> Table upload; shapefile .zip vagy GeoPackage).
// Az útvonalat írd át a sajátodra:
var DARABOK  = ee.FeatureCollection('projects/tdk2027/assets/cellas_telep');
print('Darabok száma:', DARABOK.size());
print('Az első darab:', DARABOK.first());
var ID_MEZO  = 'fid';        // a darab egyedi azonosítója
var KEEP     = ['fid', 'nev', 'fid_2'];   // a tábla további megőrzendő mezői (a feltöltött rétegen lévő nevek)

// ---------------- 2. A GHSL RÉTEG ------------------------------------
var img   = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_S_10m/2018');
var built = img.select('built_surface');          // beépített felület m^2 / 10 m-es pixel
var nres  = img.select('built_surface_nres');      // 1 = túlnyomóan nem lakóterületi pixel

// három összeg: összes, lakóterületi (nres = 0), nem lakóterületi (nres = 1)
var stack = built.rename('built')
  .addBands(built.updateMask(nres.eq(0)).rename('built_res'))
  .addBands(built.updateMask(nres.eq(1)).rename('built_nres'));

// ---------------- 3. ÖSSZEGZÉS A DARABOKRA ---------------------------
// A GEE csak a darabok alatti pixeleket számolja; országos szűrés nem kell.
// scale = 10 és a réteg eredeti vetülete: a pixelek nem mintavételeződnek újra.
var out = stack.reduceRegions({
  collection: DARABOK,
  reducer: ee.Reducer.sum(),
  scale: 10,
  crs: built.projection(),
  tileScale: 8          // bonyolult sokszögeknél csökkenti a memóriahasználatot (16-ig emelhető)
});

// ---------------- 4. ELLENŐRZÉS ÉS EXPORT ----------------------------
print('Darabok száma:', DARABOK.size());
print('Az első darab eredménye:', out.first());

Export.table.toDrive({
  collection: out,
  description: 'ghsl_darabok',
  fileNamePrefix: 'ghsl_darabok',
  fileFormat: 'CSV',
  selectors: KEEP.concat(['built', 'built_res', 'built_nres'])
});

// (opcionális) megjelenítés Magyarországra
Map.setCenter(19.5, 47.1, 7);
Map.addLayer(built.updateMask(built.gt(0)), {min: 0, max: 100, palette: ['000000', 'ffffff']}, 'Beépített felület [m2], 2018');
Map.addLayer(nres.updateMask(nres.gt(0)), {palette: ['magenta']}, 'Nem lakóterületi pixel');
Map.addLayer(DARABOK.style({color: 'ff0000', fillColor: '00000000'}), {}, 'Darabok');