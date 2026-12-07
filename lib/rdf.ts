import { parseSchoolExamId } from "@/lib/curriculum/boards";

/**
 * SKOS / PROV serialisation of the concept graph.
 * Vocabulary is defined in public/ontology/vision.ttl and constrained by public/ontology/vision-shapes.ttl.
 */
export const VIS = "https://vision.app/ontology#";
export const KG = "https://vision.app/kg/";

const PREFIXES = {
  vis: VIS,
  skos: "http://www.w3.org/2004/02/skos/core#",
  prov: "http://www.w3.org/ns/prov#",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  rdfs: "http://www.w3.org/2000/01/rdf-schema#",
  xsd: "http://www.w3.org/2001/XMLSchema#",
  dcterms: "http://purl.org/dc/terms/",
} as const;

export interface RdfConcept {
  id: string;
  examId: string;
  name: string;
  level: string;
  parentId: string | null;
  description: string | null;
  aliases?: string[];
}

export interface RdfEdge {
  fromId: string;
  toId: string;
  relation: string;
  confidence: number;
  weight: number;
  sourceType: string;
}

export interface RdfScheme {
  id: string;
  name: string;
}

export interface RdfDataset {
  schemes: RdfScheme[];
  concepts: RdfConcept[];
  edges: RdfEdge[];
  /** Emit one reified rdf:Statement per edge carrying confidence and derivation provenance. */
  provenance?: boolean;
}

const PREDICATE: Record<string, string> = {
  HAS_TOPIC: "skos:narrower",
  PREREQUISITE_OF: "vis:prerequisiteOf",
  ALIGNS_WITH: "skos:closeMatch",
  BROAD_MATCH: "skos:broadMatch",
  RELATED_TO: "skos:related",
};

const LEVEL_CLASS: Record<string, string> = {
  SUBJECT: "vis:Subject",
  TOPIC: "vis:Topic",
  FAMILY: "vis:ConceptFamily",
};

export function predicateFor(relation: string): string {
  return PREDICATE[relation] ?? `vis:${relation.toLowerCase().replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())}`;
}

/** concept:cbse-g10:mathematics-quadratic-equations → https://vision.app/kg/concept/cbse-g10/mathematics-quadratic-equations */
export function conceptIri(id: string): string {
  return `${KG}${id.split(":").map(encodeURIComponent).join("/")}`;
}

export function schemeIri(examId: string): string {
  return `${KG}scheme/${encodeURIComponent(examId)}`;
}

export function activityIri(sourceType: string): string {
  return `${VIS}derivation/${encodeURIComponent(sourceType.replace(/^RULE:/, ""))}`;
}

function expand(curie: string): string {
  const [prefix, local] = curie.split(":");
  return `${PREFIXES[prefix as keyof typeof PREFIXES]}${local}`;
}

function turtleString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r")}"`;
}

const iri = (value: string) => `<${value}>`;

export function toTurtle({ schemes, concepts, edges, provenance = true }: RdfDataset): string {
  const lines: string[] = Object.entries(PREFIXES).map(([prefix, namespace]) => `@prefix ${prefix}: <${namespace}> .`);
  lines.push("");

  for (const scheme of schemes) {
    const school = parseSchoolExamId(scheme.id);
    const facts = [`a skos:ConceptScheme`, `skos:prefLabel ${turtleString(scheme.name)}@en`, `dcterms:identifier ${turtleString(scheme.id)}`];
    if (school) facts.push(`vis:board vis:${school.board}`, `vis:grade ${school.grade}`);
    lines.push(`${iri(schemeIri(scheme.id))}\n    ${facts.join(" ;\n    ")} .`, "");
  }

  const outgoing = new Map<string, RdfEdge[]>();
  for (const edge of edges) outgoing.set(edge.fromId, [...(outgoing.get(edge.fromId) ?? []), edge]);

  for (const concept of concepts) {
    const facts = [
      `a skos:Concept, ${LEVEL_CLASS[concept.level] ?? "vis:Concept"}`,
      `skos:prefLabel ${turtleString(concept.name)}@en`,
      `skos:inScheme ${iri(schemeIri(concept.examId))}`,
      `dcterms:identifier ${turtleString(concept.id)}`,
    ];
    if (!concept.parentId) facts.push(`skos:topConceptOf ${iri(schemeIri(concept.examId))}`);
    else facts.push(`skos:broader ${iri(conceptIri(concept.parentId))}`);
    if (concept.description) facts.push(`skos:scopeNote ${turtleString(concept.description)}@en`);
    for (const alias of concept.aliases ?? []) if (alias !== concept.name) facts.push(`skos:altLabel ${turtleString(alias)}`);
    for (const edge of outgoing.get(concept.id) ?? []) facts.push(`${predicateFor(edge.relation)} ${iri(conceptIri(edge.toId))}`);
    lines.push(`${iri(conceptIri(concept.id))}\n    ${facts.join(" ;\n    ")} .`, "");
  }

  if (provenance) {
    lines.push("# Edge provenance (RDF reification): confidence and the derivation activity that produced each assertion.", "");
    for (const edge of edges) {
      lines.push(
        `[] a rdf:Statement ; rdf:subject ${iri(conceptIri(edge.fromId))} ; rdf:predicate ${predicateFor(edge.relation)} ; rdf:object ${iri(conceptIri(edge.toId))} ;`,
        `   vis:confidence "${edge.confidence}"^^xsd:decimal ; vis:weight "${edge.weight}"^^xsd:decimal ; prov:wasGeneratedBy ${iri(activityIri(edge.sourceType))} .`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

export function toJsonLd({ schemes, concepts, edges, provenance = true }: RdfDataset) {
  const outgoing = new Map<string, RdfEdge[]>();
  for (const edge of edges) outgoing.set(edge.fromId, [...(outgoing.get(edge.fromId) ?? []), edge]);

  const graph: Array<Record<string, unknown>> = schemes.map((scheme) => {
    const school = parseSchoolExamId(scheme.id);
    return {
      "@id": schemeIri(scheme.id),
      "@type": "skos:ConceptScheme",
      "skos:prefLabel": { "@value": scheme.name, "@language": "en" },
      "dcterms:identifier": scheme.id,
      ...(school ? { "vis:board": { "@id": `vis:${school.board}` }, "vis:grade": school.grade } : {}),
    };
  });

  for (const concept of concepts) {
    const node: Record<string, unknown> = {
      "@id": conceptIri(concept.id),
      "@type": ["skos:Concept", LEVEL_CLASS[concept.level] ?? "vis:Concept"],
      "skos:prefLabel": { "@value": concept.name, "@language": "en" },
      "skos:inScheme": { "@id": schemeIri(concept.examId) },
      "dcterms:identifier": concept.id,
    };
    if (concept.parentId) node["skos:broader"] = { "@id": conceptIri(concept.parentId) };
    else node["skos:topConceptOf"] = { "@id": schemeIri(concept.examId) };
    if (concept.description) node["skos:scopeNote"] = { "@value": concept.description, "@language": "en" };
    const aliases = (concept.aliases ?? []).filter((alias) => alias !== concept.name);
    if (aliases.length) node["skos:altLabel"] = aliases;
    for (const edge of outgoing.get(concept.id) ?? []) {
      const predicate = predicateFor(edge.relation);
      node[predicate] = [...((node[predicate] as unknown[]) ?? []), { "@id": conceptIri(edge.toId) }];
    }
    graph.push(node);
  }

  if (provenance) {
    for (const edge of edges) {
      graph.push({
        "@type": "rdf:Statement",
        "rdf:subject": { "@id": conceptIri(edge.fromId) },
        "rdf:predicate": { "@id": expand(predicateFor(edge.relation)) },
        "rdf:object": { "@id": conceptIri(edge.toId) },
        "vis:confidence": { "@value": String(edge.confidence), "@type": "xsd:decimal" },
        "vis:weight": { "@value": String(edge.weight), "@type": "xsd:decimal" },
        "prov:wasGeneratedBy": { "@id": activityIri(edge.sourceType) },
      });
    }
  }

  return { "@context": { ...PREFIXES }, "@graph": graph };
}
