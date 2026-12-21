# ADR-004: Career Tally Data Layer (PostgreSQL 18 + `pgvector` + RLS + Redis)

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** Career Tally Persistence, Semantic Search, Security, and Caching

## Context
Career Tally is an evidence-first career intelligence platform and job-application pipeline. It must store highly structured relational records (projects, metrics, roles, applications, audit trails) alongside vector embeddings for semantic matching against job descriptions—while enforcing strict data isolation and supporting fast, repeatable deployments.

Earlier iterations relied on a standalone vector database (ChromaDB) alongside a relational store, which created synchronization overhead, extra container maintenance, and split backup procedures.

## Decision
Consolidate Career Tally's persistence layer onto **PostgreSQL 18 with `pgvector` and Row-Level Security (RLS)**, paired with a dedicated **Redis** instance for ephemeral state:

- **Unified Relational + Vector Storage:** Sunset ChromaDB and store both structured career evidence and vector embeddings inside PostgreSQL 18 using `pgvector`. Every record and its embedding participate in the same ACID transactions and backup snapshot.
- **Database-Enforced Isolation (RLS):** Enforce tenant and record-level access policies directly inside PostgreSQL using Row-Level Security, backed by automated RLS test suites and versioned SQL schema migrations (`0001`–`0007`).
- **Dedicated Ephemeral Layer (Redis):** Run a scoped Redis container (`career-redis`) secured with ACLs (injected via `bws`) for caching, rate limiting, and transient job/queue coordination—never as a primary source of truth.

## Alternatives Considered

- **Dedicated Vector Database (ChromaDB / Qdrant / Pinecone) + PostgreSQL:**
  - *Rejected for Career Tally:* Keeps vector indexing decoupled, but introduces dual-write consistency bugs (deleted or updated relational records leaving orphaned embeddings), increases operational surface area, and adds unnecessary complexity at Career Tally's vector scale.
- **Application-Layer Authorization Only (No RLS):**
  - *Rejected:* Simpler to write initial queries, but a single missed `WHERE` clause in an API route or agent-generated query risks cross-scope data exposure. RLS provides defense-in-depth at the storage engine boundary.
- **Document / NoSQL Database (MongoDB):**
  - *Rejected:* Career evidence, project timelines, and application pipelines are inherently relational and require strict schema migrations and referential integrity.

## Consequences & Trade-offs

- **Pros:**
  - Eliminates an entire database engine (ChromaDB) from the stack, reducing memory footprint, backup complexity, and sync bugs.
  - Supports hybrid queries (filtering by structured metadata + cosine similarity in a single SQL statement).
  - Demonstrates production-grade data engineering practices (versioned migrations, RLS verification tests, ACL-locked Redis).
- **Cons / Risks:**
  - Requires careful index tuning (e.g., HNSW/IVFFlat parameters) as embedding volume grows.
  - RLS policies add query-planning overhead and require disciplined session-context handling in `career-api` to avoid accidental lockouts or overly broad service-role bypasses.
- **Revisit Trigger:**
  - Re-evaluate dedicated vector infrastructure only if embedding counts scale into the tens of millions and vector search latency begins impacting core transactional workloads.
