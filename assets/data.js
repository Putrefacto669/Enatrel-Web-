/* =========================================================================
   Datos del mapa de infraestructura.
   Fuente: notas y páginas oficiales publicadas en enatrel.gob.ni (consulta dic. 2026).
   Coordenadas: referenciales, a nivel de cabecera municipal o zona indicada
   en la fuente. No representan la ubicación técnica exacta de las obras.
   ========================================================================= */
window.ENATREL_DATA = {
  points: [
    // --- Transmisión ---------------------------------------------------
    {
      id: "se-carlos-fonseca", type: "transmision",
      name: "Subestación Carlos Fonseca 138 kV", place: "El Crucero, Managua",
      coords: [11.99, -86.31], kpi: "US$ 16.73 M",
      desc: "Nueva subestación y ampliación de SE San Rafael del Sur, Villa El Carmen y Ticuantepe III.",
      url: "https://www.enatrel.gob.ni/inversiones-ejecutadas/"
    },
    {
      id: "se-aeropuerto", type: "transmision",
      name: "Subestación Aeropuerto", place: "Managua",
      coords: [12.141, -86.168], kpi: "30/40 MVA",
      desc: "En servicio desde el 28 de noviembre de 2023. Se interconecta con las subestaciones Tipitapa y Oriental.",
      url: "https://www.enatrel.gob.ni/entra-en-servicio-subestacion-aeropuerto/"
    },
    {
      id: "se-matiguas", type: "transmision",
      name: "Reactor 10 MVAR — SE Matiguás", place: "Matiguás, Matagalpa",
      coords: [12.837, -85.462], kpi: "10 MVAR",
      desc: "Reactor instalado para estabilizar la tensión en la línea que interconecta Mulukukú, Siuna, Rosita y Bilwi.",
      url: "https://www.enatrel.gob.ni/enatrel-garantiza-transporte-de-la-energia-en-el-caribe-norte/"
    },
    {
      id: "se-rosita", type: "transmision",
      name: "Subestación Rosita", place: "Rosita, RACCN",
      coords: [13.927, -84.403], kpi: "Caribe Norte",
      desc: "Parte del proyecto de 208 km de línea de transmisión en la Costa Caribe Norte (US$ 45.49 M).",
      url: "https://www.enatrel.gob.ni/inversiones-ejecutadas/"
    },
    {
      id: "se-bilwi", type: "transmision",
      name: "Subestación Bilwi", place: "Bilwi, RACCN",
      coords: [14.033, -83.389], kpi: "Caribe Norte",
      desc: "Parte del proyecto Costa Caribe Norte, que incluye 150 km de red para interconectar Waspam.",
      url: "https://www.enatrel.gob.ni/inversiones-ejecutadas/"
    },

    // --- Electrificación (notas de prensa, diciembre 2026) --------------
    { id: "e-pochotillo", type: "electrificacion", name: "Comunidad Pochotillo", place: "San Francisco Libre, Managua", coords: [12.506, -86.300], kpi: "30 viviendas", desc: "169 habitantes · 1.46 km de red · PNESER.", url: "https://www.enatrel.gob.ni/familias-de-san-francisco-libre-atendidas-con-proyecto-de-electrificacion/" },
    { id: "e-josefa", type: "electrificacion", name: "Colonia Josefa Laínez", place: "Villa El Carmen, Managua", coords: [11.980, -86.507], kpi: "57 viviendas", desc: "320 habitantes · 0.68 km de red · PSSEN.", url: "https://www.enatrel.gob.ni/colonia-josefa-lainez-en-villa-el-carmen-con-energia-electrica-de-calidad/" },
    { id: "e-jocote", type: "electrificacion", name: "Comunidad El Jocote", place: "Teustepe, Boaco", coords: [12.420, -85.797], kpi: "51 viviendas", desc: "306 habitantes · 3.05 km de red · Fondos del Tesoro.", url: "https://www.enatrel.gob.ni/comunidad-el-jocote-en-teustepe-boaco-con-energia-electrica-de-calidad/" },
    { id: "e-tierras", type: "electrificacion", name: "Comunidad Tierras de Sandino", place: "Tola, Rivas", coords: [11.439, -85.939], kpi: "165 viviendas", desc: "927 habitantes · 10.85 km de red · Fondos del Tesoro.", url: "https://www.enatrel.gob.ni/comunidad-tierras-de-sandino-en-tola-rivas-con-energia-electrica-de-calidad/" },
    { id: "e-silva", type: "electrificacion", name: "Barrio Jesús Silva Colage", place: "Mateare, Managua", coords: [12.237, -86.430], kpi: "176 viviendas", desc: "989 habitantes · 1.84 km de red · PSSEN.", url: "https://www.enatrel.gob.ni/barrio-jesus-silva-colage-en-mateare-con-energia-electrica-de-calidad/" },
    { id: "e-zacaton", type: "electrificacion", name: "Zacatón – Sector El Tamarindo", place: "Cinco Pinos, Chinandega", coords: [13.229, -86.869], kpi: "35 viviendas", desc: "184 habitantes · 1.04 km de red · PNESER.", url: "https://www.enatrel.gob.ni/comunidad-zacaton-sector-el-tamarindo-en-cinco-pinos-con-energia-electrica-de-calidad/" },
    { id: "e-tomvalle", type: "electrificacion", name: "Comunidad Tom Valle", place: "El Viejo, Chinandega", coords: [12.663, -87.166], kpi: "110 viviendas", desc: "579 habitantes · 7.86 km de red · PNESER.", url: "https://www.enatrel.gob.ni/comunidad-tom-valle-en-el-viejo-chinandega-con-energia-electrica-de-calidad/" },
    { id: "e-brumas", type: "electrificacion", name: "Comunidad Las Brumas", place: "El Tuma – La Dalia, Matagalpa", coords: [13.136, -85.739], kpi: "51 viviendas", desc: "268 habitantes · 4.16 km de red · Fondos del Tesoro.", url: "https://www.enatrel.gob.ni/comunidad-las-brumas-en-el-tuma-la-daliacon-energia-electrica-de-calidad-2/" },
    { id: "e-rodeo", type: "electrificacion", name: "El Rodeo – Sector El Carao", place: "Pueblo Nuevo, Estelí", coords: [13.381, -86.481], kpi: "16 viviendas", desc: "96 habitantes · 0.63 km de red · Fondos del Tesoro.", url: "https://www.enatrel.gob.ni/comunidadel-rodeo-sector-el-caraoen-pueblo-nuevo-esteliatendida-con-proyecto-de-electrificacion/" },
    { id: "e-rioarriba", type: "electrificacion", name: "Comunidad Río Arriba", place: "Palacagüina, Madriz", coords: [13.456, -86.406], kpi: "21 viviendas", desc: "126 habitantes · 0.51 km de red · Fondos del Tesoro.", url: "https://www.enatrel.gob.ni/palacaguina-celebra-electrificacion-de-comunidad-rio-arriba-5-2/" },

    // --- Institucional --------------------------------------------------
    {
      id: "sede", type: "institucional",
      name: "Oficinas centrales ENATREL", place: "Villa Fontana, Managua",
      coords: [12.1135, -86.2615], kpi: "Sede",
      desc: "De la rotonda Centroamérica 700 m al oeste. Tel. +505 2252-7400.",
      url: "#contacto"
    }
  ],

  // Trazo esquemático (entre cabeceras) de la línea Caribe Norte.
  lines: [
    {
      id: "linea-caribe-norte",
      name: "Línea Mulukukú – Siuna – Rosita – Bilwi (trazo esquemático)",
      coords: [[13.171, -84.957], [13.733, -84.775], [13.927, -84.403], [14.033, -83.389]]
    }
  ],

  labels: {
    transmision: "Transmisión",
    electrificacion: "Electrificación",
    institucional: "Institucional"
  }
};
