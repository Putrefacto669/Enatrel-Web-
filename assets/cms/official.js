/* =========================================================================
   Notas oficiales de ENATREL (diciembre 2026) para leer dentro del portal.
   Los datos (comunidad, habitantes, viviendas, km, inversión y fuente de
   financiamiento) provienen de las notas de prensa publicadas en
   enatrel.gob.ni. La redacción es propia; cada nota enlaza a su original.
   ========================================================================= */
(() => {
  "use strict";

  const notes = [
    {
      slug: "pochotillo-san-francisco-libre",
      title: "Familias de San Francisco Libre, atendidas con proyecto de electrificación",
      date: "2026-12-14",
      community: "Pochotillo", municipality: "San Francisco Libre", department: "Managua",
      people: 169, homes: 30, km: "1.46", investment: "C$ 1,607,000",
      fund: "Programa Nacional de Electrificación Sostenible y Energías Renovables (PNESER)", fundTag: "PNESER",
      img: "assets/img/noticia-pochotillo.jpg", alt: "Familia de la comunidad Pochotillo en San Francisco Libre.",
      source: "https://www.enatrel.gob.ni/familias-de-san-francisco-libre-atendidas-con-proyecto-de-electrificacion/"
    },
    {
      slug: "josefa-lainez-villa-el-carmen",
      title: "Colonia Josefa Laínez, en Villa El Carmen, con energía eléctrica de calidad",
      date: "2026-12-11",
      community: "Colonia Josefa Laínez", municipality: "Villa El Carmen", department: "Managua",
      people: 320, homes: 57, km: "0.68", investment: "C$ 1,182,000",
      fund: "Programa de Sostenibilidad del Sector Eléctrico de Nicaragua (PSSEN)", fundTag: "PSSEN",
      img: "assets/img/noticia-josefa-lainez.jpg", alt: "Vecinos de la Colonia Josefa Laínez en Villa El Carmen.",
      source: "https://www.enatrel.gob.ni/colonia-josefa-lainez-en-villa-el-carmen-con-energia-electrica-de-calidad/"
    },
    {
      slug: "el-jocote-teustepe",
      title: "Comunidad El Jocote, en Teustepe, Boaco, con energía eléctrica de calidad",
      date: "2026-12-10",
      community: "El Jocote", municipality: "Teustepe", department: "Boaco",
      people: 306, homes: 51, km: "3.05", investment: "C$ 3,169,000",
      fund: "Fondos del Tesoro de la República", fundTag: "FondosDelTesoro",
      img: "assets/img/noticia-el-jocote.jpg", alt: "Medidores eléctricos instalados en la comunidad El Jocote, Teustepe.",
      source: "https://www.enatrel.gob.ni/comunidad-el-jocote-en-teustepe-boaco-con-energia-electrica-de-calidad/"
    },
    {
      slug: "tierras-de-sandino-tola",
      title: "Comunidad Tierras de Sandino, en Tola, Rivas, con energía eléctrica de calidad",
      date: "2026-12-09",
      community: "Tierras de Sandino", municipality: "Tola", department: "Rivas",
      people: 927, homes: 165, km: "10.85", investment: "C$ 12,437,000",
      fund: "Fondos del Tesoro de la República", fundTag: "FondosDelTesoro",
      img: "assets/img/proyecto-tierras-de-sandino.jpg", alt: "Habitante de la comunidad Tierras de Sandino tras la llegada del servicio eléctrico.",
      source: "https://www.enatrel.gob.ni/comunidad-tierras-de-sandino-en-tola-rivas-con-energia-electrica-de-calidad/"
    },
    {
      slug: "tom-valle-el-viejo",
      title: "Comunidad Tom Valle, en El Viejo, Chinandega, con energía eléctrica de calidad",
      date: "2026-12-04",
      community: "Tom Valle (El Chorizo, San Antonio–Santa Cruz)", municipality: "El Viejo", department: "Chinandega",
      people: 579, homes: 110, km: "7.86", investment: "C$ 8,658,000",
      fund: "Programa Nacional de Electrificación Sostenible y Energías Renovables (PNESER)", fundTag: "PNESER",
      img: "assets/img/noticia-tom-valle.jpg", alt: "Habitante de la comunidad Tom Valle en El Viejo, Chinandega.",
      source: "https://www.enatrel.gob.ni/comunidad-tom-valle-en-el-viejo-chinandega-con-energia-electrica-de-calidad/"
    },
    {
      slug: "las-brumas-el-tuma-la-dalia",
      title: "Comunidad Las Brumas, en El Tuma La Dalia, con energía eléctrica de calidad",
      date: "2026-12-04",
      community: "Las Brumas", municipality: "El Tuma – La Dalia", department: "Matagalpa",
      people: 268, homes: 51, km: "4.16", investment: "C$ 3,488,000",
      fund: "Fondos del Tesoro de la República", fundTag: "FondosDelTesoro",
      img: "assets/img/noticia-las-brumas.jpg", alt: "Comunidad Las Brumas en El Tuma La Dalia, Matagalpa.",
      source: "https://www.enatrel.gob.ni/comunidad-las-brumas-en-el-tuma-la-daliacon-energia-electrica-de-calidad-2/"
    }
  ];

  const fmtInt = n => n.toLocaleString("en-US");
  const deptTag = d => d.replace(/\s+/g, "");

  // Convierte cada nota en el mismo formato que usan las noticias del panel
  window.ENATREL_OFFICIAL = notes.map(n => ({
    id: n.slug,
    source: "official",
    sourceURL: n.source,
    title: n.title,
    date: n.date,
    category: "Electrificación",
    coverURL: n.img,
    coverAlt: n.alt,
    tags: ["Electrificación", deptTag(n.department), n.fundTag],
    summary: `${fmtInt(n.people)} habitantes de ${n.homes} viviendas de la comunidad ${n.community} cuentan con servicio eléctrico tras la construcción de ${n.km} km de red de distribución.`,
    body: `
      <p>ENATREL ejecutó un proyecto de electrificación en la comunidad <strong>${n.community}</strong>, municipio de ${n.municipality}, departamento de ${n.department}. La obra lleva el servicio eléctrico a ${fmtInt(n.people)} habitantes de ${n.homes} viviendas.</p>
      <h2>Datos del proyecto</h2>
      <ul>
        <li><strong>Habitantes atendidos:</strong> ${fmtInt(n.people)}</li>
        <li><strong>Viviendas:</strong> ${n.homes}</li>
        <li><strong>Red de distribución construida:</strong> ${n.km} km</li>
        <li><strong>Inversión:</strong> ${n.investment}</li>
        <li><strong>Financiamiento:</strong> ${n.fund}</li>
      </ul>
      <h2>Coordinación local</h2>
      <p>Según la nota oficial, el proyecto se realizó en coordinación con la municipalidad de ${n.municipality} y forma parte del programa nacional para llevar energía eléctrica a todos los hogares del país.</p>`,
    status: "published"
  })).concat([
    {
      id: "subestacion-aeropuerto",
      source: "official",
      sourceURL: "https://www.enatrel.gob.ni/entra-en-servicio-subestacion-aeropuerto/",
      title: "Entra en servicio la Subestación Aeropuerto",
      date: "2023-12-01",
      category: "Transmisión",
      coverURL: "assets/img/subestacion-managua-sur.jpg",
      coverAlt: "Imagen referencial: patio de una subestación eléctrica en Managua.",
      tags: ["Transmisión", "Subestaciones", "Managua"],
      summary: "La nueva subestación, en servicio desde el 28 de noviembre de 2023, se interconecta con las subestaciones Tipitapa y Oriental y alivia su carga.",
      body: `
        <p>El 28 de noviembre de 2023 entró en servicio la <strong>Subestación Aeropuerto</strong>, en Managua. Se interconecta con las subestaciones Tipitapa y Oriental, lo que reduce la carga de ambas y permite atender la demanda del Aeropuerto Internacional Augusto C. Sandino.</p>
        <h2>Equipamiento</h2>
        <ul>
          <li><strong>Bahías:</strong> 3 (2 de línea y 1 de transformación)</li>
          <li><strong>Transformador:</strong> 30/40 MVA</li>
          <li>Equipos de medición, control y protecciones</li>
        </ul>
        <h2>Distribución</h2>
        <p>En paralelo, Disnorte-Dissur puso en servicio 4 circuitos de distribución alimentados desde la nueva subestación, entre ellos los que abastecen al complejo de zonas francas y al aeropuerto.</p>`,
      status: "published"
    },
    {
      id: "reactor-matiguas",
      source: "official",
      sourceURL: "https://www.enatrel.gob.ni/enatrel-garantiza-transporte-de-la-energia-en-el-caribe-norte/",
      title: "ENATREL instala reactor de 10 MVAR para el transporte de energía en el Caribe Norte",
      date: "2023-08-24",
      category: "Transmisión",
      coverURL: "assets/img/proyecto-subestacion-patio.jpg",
      coverAlt: "Imagen referencial: técnicos trabajando en el patio de una subestación.",
      tags: ["Transmisión", "Subestaciones", "Matagalpa", "CaribeNorte"],
      summary: "El nuevo reactor en la Subestación Matiguás estabiliza la tensión en la línea que interconecta Mulukukú, Siuna, Rosita y Bilwi.",
      body: `
        <p>ENATREL instaló y puso en servicio un <strong>reactor de 10 MVAR</strong> en la Subestación Matiguás, en el departamento de Matagalpa.</p>
        <h2>Por qué era necesario</h2>
        <p>La línea que interconecta las subestaciones Mulukukú, Siuna, Rosita y Bilwi recorre tramos muy largos, en los que la tensión tiende a variar. El reactor estabiliza el voltaje y evita sobretensiones que provoquen disturbios en el Sistema Interconectado de la zona del Caribe Norte.</p>
        <h2>Ejecución</h2>
        <p>El montaje, las pruebas y la puesta en marcha estuvieron a cargo del personal del Departamento de Transformadores de Potencia de ENATREL.</p>`,
      status: "published"
    }
  ]);
})();
