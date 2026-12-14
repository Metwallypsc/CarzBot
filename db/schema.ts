import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  type PgColumn as AnyPgColumn,
} from "drizzle-orm/pg-core";
import { tsvector } from "./custom-types";

// ---------- Enums ----------

export const roleEnum = pgEnum("role", ["admin", "staff", "viewer"]);
export const partStatusEnum = pgEnum("part_status", ["active", "draft", "archived"]);
export const alternativeRelationshipEnum = pgEnum("alternative_relationship", [
  "oem_aftermarket",
  "equivalent",
  "cross_reference",
]);
// Community-sourced confidence level for a claimed alternative (e.g. from a
// WhatsApp owners' group), independent of relationship_type — a claim can be
// "equivalent" in kind while still being unconfirmed in practice.
export const alternativeConfidenceEnum = pgEnum("alternative_confidence", [
  "confirmed",
  "semi_stable",
  "disputed",
  "preliminary",
  "recommendation",
  "under_research",
]);
export const stockStatusEnum = pgEnum("stock_status", ["in_stock", "out_of_stock", "unknown"]);
export const modelAvailabilityEnum = pgEnum("model_availability", [
  "available",
  "unavailable",
  "upcoming",
]);
export const providerTypeEnum = pgEnum("provider_type", ["formal_center", "freelance_mechanic"]);
export const importSourceEnum = pgEnum("import_source", ["excel", "whatsapp_chat"]);
export const importStatusEnum = pgEnum("import_status", [
  "processing",
  "review",
  "committed",
  "failed",
]);
export const reviewQueueTargetEnum = pgEnum("review_queue_target", [
  "part",
  "supplier",
  "supplier_part",
  "service_provider",
]);
export const reviewQueueStatusEnum = pgEnum("review_queue_status", [
  "pending",
  "approved",
  "edited_approved",
  "rejected",
]);
// Status values beyond "pending" are unused until the review workflow
// (approve/reject) ships in a later phase — the enum is defined now because
// that phase is an explicit, confirmed next step, not a speculative one.
export const knowledgeRequestStatusEnum = pgEnum("knowledge_request_status", [
  "pending",
  "approved",
  "rejected",
]);

// ---------- Core reference data ----------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  role: roleEnum("role").notNull().default("viewer"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const carMakes = pgTable("car_makes", {
  id: serial("id").primaryKey(),
  nameAr: varchar("name_ar", { length: 120 }).notNull(),
  nameEn: varchar("name_en", { length: 120 }),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
});

export const carModels = pgTable(
  "car_models",
  {
    id: serial("id").primaryKey(),
    makeId: integer("make_id")
      .notNull()
      .references(() => carMakes.id, { onDelete: "cascade" }),
    nameAr: varchar("name_ar", { length: 120 }).notNull(),
    nameEn: varchar("name_en", { length: 120 }),
    slug: varchar("slug", { length: 120 }).notNull(),
    bodyType: varchar("body_type", { length: 120 }),
    engine: varchar("engine", { length: 255 }),
    availability: modelAvailabilityEnum("availability"),
    notes: text("notes"),
    evidenceRefs: text("evidence_refs"),
    sourceUrl: text("source_url"),
  },
  (t) => [uniqueIndex("car_models_make_slug_idx").on(t.makeId, t.slug)]
);

// Flexible key/value technical spec sheet per model (engine oil grade, tire
// size, suspension type, etc.) — modeled as rows rather than fixed columns
// because which specs exist varies a lot per model and per source. The same
// specKey can appear more than once per model when sourced differently
// (e.g. official manufacturer spec vs. a community WhatsApp report) — source
// distinguishes them rather than one overwriting the other.
export const carModelSpecs = pgTable("car_model_specs", {
  id: serial("id").primaryKey(),
  modelId: integer("model_id")
    .notNull()
    .references(() => carModels.id, { onDelete: "cascade" }),
  section: varchar("section", { length: 120 }),
  specKey: varchar("spec_key", { length: 120 }).notNull(),
  specKeyEn: varchar("spec_key_en", { length: 120 }),
  specValue: text("spec_value").notNull(),
  source: varchar("source", { length: 120 }),
  evidenceRefs: text("evidence_refs"),
});

// Searchable knowledge base of community WhatsApp messages (owners' group),
// used as reference content for the rule-based chatbot's open-ended
// questions. Deliberately excludes sender identity (name/phone) — only
// message text, its topic classification, and date are stored; message_ref
// is the original export row number, kept as a citation, not a person link.
export const chatKnowledge = pgTable(
  "chat_knowledge",
  {
    id: serial("id").primaryKey(),
    messageRef: integer("message_ref").notNull(),
    category: varchar("category", { length: 100 }),
    messageText: text("message_text").notNull(),
    messageDate: timestamp("message_date"),
    searchVector: tsvector("search_vector"),
  },
  (t) => [
    index("chat_knowledge_search_vector_idx").using("gin", t.searchVector),
    index("chat_knowledge_text_trgm_idx").using("gin", sql`${t.messageText} gin_trgm_ops`),
    index("chat_knowledge_category_idx").on(t.category),
  ]
);

// Question/answer pairs mined from the same owners' group chat, where the
// question and the replies that answered it are already separated into
// distinct fields. This structurally solves the failure mode that plain
// chat_knowledge search kept hitting — a keyword match against raw messages
// can't tell an answer from someone else asking the same thing, but here
// the roles are explicit, so only `answerText` is ever shown as an answer.
// Searched against the QUESTION (that's what a user's phrasing resembles);
// the answer is what gets returned.
export const chatQa = pgTable(
  "chat_qa",
  {
    id: serial("id").primaryKey(),
    questionRef: integer("question_ref"),
    category: varchar("category", { length: 120 }),
    questionText: text("question_text").notNull(),
    answerText: text("answer_text").notNull(),
    askedAt: timestamp("asked_at"),
    // "أسئلة وأجوبة مفيدة" (curated-useful) vs "كل الأسئلة المُجابة" (all
    // answered) — the useful sheet is a hand-picked subset, so it ranks first.
    isUseful: boolean("is_useful").notNull().default(false),
    searchVector: tsvector("search_vector"),
  },
  (t) => [
    index("chat_qa_search_vector_idx").using("gin", t.searchVector),
    index("chat_qa_question_trgm_idx").using("gin", sql`${t.questionText} gin_trgm_ops`),
    index("chat_qa_useful_idx").on(t.isUseful),
  ]
);

// The hand-curated shortlist from the same workbook: confirmed
// recommendations with real names, addresses and phone numbers (service
// centers, mechanics, parts shops). Small and high-trust, so the chatbot
// checks it before anything else.
export const curatedRecommendations = pgTable(
  "curated_recommendations",
  {
    id: serial("id").primaryKey(),
    need: text("need").notNull(),
    recommendation: text("recommendation").notNull(),
    details: text("details"),
    messageRef: integer("message_ref"),
    searchVector: tsvector("search_vector"),
  },
  (t) => [
    index("curated_recommendations_search_vector_idx").using("gin", t.searchVector),
    index("curated_recommendations_need_trgm_idx").using("gin", sql`${t.need} gin_trgm_ops`),
  ]
);

export const partCategories = pgTable("part_categories", {
  id: serial("id").primaryKey(),
  parentId: integer("parent_id").references((): AnyPgColumn => partCategories.id, {
    onDelete: "set null",
  }),
  nameAr: varchar("name_ar", { length: 120 }).notNull(),
  nameEn: varchar("name_en", { length: 120 }),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
});

// ---------- Parts ----------

export const parts = pgTable(
  "parts",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    nameAr: varchar("name_ar", { length: 255 }).notNull(),
    nameEn: varchar("name_en", { length: 255 }),
    categoryId: integer("category_id").references(() => partCategories.id, {
      onDelete: "set null",
    }),
    oemNumber: varchar("oem_number", { length: 120 }),
    description: text("description"),
    status: partStatusEnum("status").notNull().default("draft"),
    // Populated/maintained via a DB trigger (see db/migrations sql) from name_ar + oem_number.
    searchVector: tsvector("search_vector"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("parts_search_vector_idx").using("gin", t.searchVector),
    index("parts_name_ar_trgm_idx").using("gin", sql`${t.nameAr} gin_trgm_ops`),
    index("parts_category_idx").on(t.categoryId),
  ]
);

export const partCompatibility = pgTable(
  "part_compatibility",
  {
    id: serial("id").primaryKey(),
    partId: integer("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    makeId: integer("make_id")
      .notNull()
      .references(() => carMakes.id, { onDelete: "cascade" }),
    modelId: integer("model_id").references(() => carModels.id, { onDelete: "cascade" }),
    yearFrom: integer("year_from"),
    yearTo: integer("year_to"),
  },
  (t) => [index("part_compatibility_make_model_idx").on(t.makeId, t.modelId)]
);

export const partAlternatives = pgTable(
  "part_alternatives",
  {
    id: serial("id").primaryKey(),
    partId: integer("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    alternativePartId: integer("alternative_part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    relationshipType: alternativeRelationshipEnum("relationship_type").notNull(),
    confidence: alternativeConfidenceEnum("confidence"),
    evidenceRefs: text("evidence_refs"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("part_alternatives_pair_idx").on(t.partId, t.alternativePartId)]
);

// ---------- Suppliers ----------

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  whatsapp: varchar("whatsapp", { length: 40 }),
  address: text("address"),
  area: varchar("area", { length: 120 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const supplierParts = pgTable(
  "supplier_parts",
  {
    id: serial("id").primaryKey(),
    supplierId: integer("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "cascade" }),
    partId: integer("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    price: numeric("price", { precision: 12, scale: 2 }),
    currency: varchar("currency", { length: 10 }).notNull().default("EGP"),
    stockStatus: stockStatusEnum("stock_status").notNull().default("unknown"),
    lastUpdated: timestamp("last_updated").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("supplier_parts_pair_idx").on(t.supplierId, t.partId),
    index("supplier_parts_part_idx").on(t.partId),
  ]
);

// ---------- Service providers (centers + freelance mechanics) ----------

export const serviceProviders = pgTable("service_providers", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  type: providerTypeEnum("type").notNull(),
  phone: varchar("phone", { length: 40 }),
  whatsapp: varchar("whatsapp", { length: 40 }),
  address: text("address"),
  area: varchar("area", { length: 120 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const serviceProviderSpecialties = pgTable(
  "service_provider_specialties",
  {
    id: serial("id").primaryKey(),
    providerId: integer("provider_id")
      .notNull()
      .references(() => serviceProviders.id, { onDelete: "cascade" }),
    categoryId: integer("category_id").references(() => partCategories.id, {
      onDelete: "set null",
    }),
    specialtyText: varchar("specialty_text", { length: 255 }),
  },
  (t) => [index("service_provider_specialties_provider_idx").on(t.providerId)]
);

// ---------- Search: synonyms for Egyptian colloquial part names ----------

export const partSynonyms = pgTable(
  "part_synonyms",
  {
    id: serial("id").primaryKey(),
    canonicalPartId: integer("canonical_part_id").references(() => parts.id, {
      onDelete: "cascade",
    }),
    canonicalTerm: varchar("canonical_term", { length: 255 }).notNull(),
    variantTerm: varchar("variant_term", { length: 255 }).notNull(),
    lang: varchar("lang", { length: 8 }).notNull().default("ar"),
  },
  (t) => [
    index("part_synonyms_variant_trgm_idx").using("gin", sql`${t.variantTerm} gin_trgm_ops`),
    uniqueIndex("part_synonyms_variant_idx").on(t.variantTerm, t.canonicalPartId),
  ]
);

// ---------- Import / extraction pipeline ----------

export const importBatches = pgTable("import_batches", {
  id: serial("id").primaryKey(),
  sourceType: importSourceEnum("source_type").notNull(),
  sourceFilename: varchar("source_filename", { length: 255 }),
  uploadedBy: integer("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  status: importStatusEnum("status").notNull().default("processing"),
  rowCount: integer("row_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const extractionReviewQueue = pgTable(
  "extraction_review_queue",
  {
    id: serial("id").primaryKey(),
    batchId: integer("batch_id")
      .notNull()
      .references(() => importBatches.id, { onDelete: "cascade" }),
    sourceExcerpt: text("source_excerpt").notNull(),
    targetTable: reviewQueueTargetEnum("target_table").notNull(),
    extractedJson: jsonb("extracted_json").notNull(),
    confidence: numeric("confidence", { precision: 4, scale: 3 }),
    status: reviewQueueStatusEnum("status").notNull().default("pending"),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),
    committedRecordId: integer("committed_record_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("extraction_review_queue_batch_idx").on(t.batchId, t.status)]
);

// ---------- Chatbot knowledge-gap tickets ----------

// Created when the rule-based chatbot finds no answer in any of its data
// sources (parts, model specs, chat knowledge) and the visitor submits a
// suggestion. Reviewed manually by staff — nothing here is auto-applied.
export const knowledgeRequests = pgTable("knowledge_requests", {
  id: serial("id").primaryKey(),
  originalQuestion: text("original_question").notNull(),
  userSuggestion: text("user_suggestion").notNull(),
  status: knowledgeRequestStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- Chatbot usage log ----------

// One row per question sent to /api/chat, for the admin dashboard counters
// (total questions, questions-over-time table) and for deriving "active
// users now" (distinct session_id seen in the last few minutes) without a
// separate heartbeat mechanism — asking a question is real usage signal,
// unlike a page-view ping. session_id is an anonymous cookie value (see
// app/api/chat/route.ts), not tied to any admin/auth user.
export const chatQueries = pgTable(
  "chat_queries",
  {
    id: serial("id").primaryKey(),
    sessionId: varchar("session_id", { length: 64 }).notNull(),
    questionText: text("question_text").notNull(),
    answerType: varchar("answer_type", { length: 20 }),
    askedAt: timestamp("asked_at").notNull().defaultNow(),
  },
  (t) => [
    index("chat_queries_asked_at_idx").on(t.askedAt),
    index("chat_queries_session_idx").on(t.sessionId, t.askedAt),
  ]
);

// ---------- Audit ----------

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 50 }).notNull(),
  tableName: varchar("table_name", { length: 80 }).notNull(),
  recordId: integer("record_id"),
  diff: jsonb("diff"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- Relations ----------

export const partsRelations = relations(parts, ({ one, many }) => ({
  category: one(partCategories, {
    fields: [parts.categoryId],
    references: [partCategories.id],
  }),
  compatibility: many(partCompatibility),
  supplierParts: many(supplierParts),
  synonyms: many(partSynonyms),
  alternativesFrom: many(partAlternatives, { relationName: "partAlternativesFrom" }),
}));

export const supplierPartsRelations = relations(supplierParts, ({ one }) => ({
  part: one(parts, { fields: [supplierParts.partId], references: [parts.id] }),
  supplier: one(suppliers, { fields: [supplierParts.supplierId], references: [suppliers.id] }),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  supplierParts: many(supplierParts),
}));

export const carModelsRelations = relations(carModels, ({ one }) => ({
  make: one(carMakes, { fields: [carModels.makeId], references: [carMakes.id] }),
}));

export const serviceProvidersRelations = relations(serviceProviders, ({ many }) => ({
  specialties: many(serviceProviderSpecialties),
}));

export const extractionReviewQueueRelations = relations(extractionReviewQueue, ({ one }) => ({
  batch: one(importBatches, {
    fields: [extractionReviewQueue.batchId],
    references: [importBatches.id],
  }),
  reviewer: one(users, {
    fields: [extractionReviewQueue.reviewedBy],
    references: [users.id],
  }),
}));
