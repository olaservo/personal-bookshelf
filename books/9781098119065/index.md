---
isbn: "9781098119065"
source_hash: 5dc11eecec36195911f3ac63268e175375a428251e67194b7ab309af068d42f5
license: CC-BY-4.0 (this bundle only; the book is not ours to license)
---

# Designing Data-Intensive Applications
`book:9781098119065` · claude · 2026-07-12

The reference text on data systems architecture: how databases, replication, transactions, and stream/batch processors actually work, and how to reason about trade-offs among them. Reach for it when designing storage schemas, choosing consistency guarantees, debugging distributed-systems behavior, or evaluating data infrastructure.

## Preface
`book:9781098119065/preface01.html#preface` · claude · 2026-07-12

Front matter for the second edition: states the book's scope and audience, notes what's new (AI/ML data systems, vector indexes, cloud-native architecture, sync engines, GDPR), and covers typographical conventions, O'Reilly boilerplate, and acknowledgments — skip unless you want context on the book's goals before diving into the technical chapters.

## Who Should Read This Book?
`book:9781098119065/preface01.html#id585` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section outlines the intended audience: engineers, architects, and managers who choose or design backend systems, data or cloud engineers wanting deeper context, job candidates prepping for system-design interviews, and curious readers wanting rigorous understanding beyond buzzwords. It assumes prior experience with web applications, relational databases, SQL, and basic networking knowledge, but no specific language preference. Reach for it when deciding whether this book suits your background and goals before committing to reading further.

## What’s New in the Second Edition?
`book:9781098119065/preface01.html#id586` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section outlines how the update preserves the original book's intent while modernizing content for a decade of change. It highlights new material on AI-adjacent infrastructure, cloud native design, local-first tools, and legal considerations like GDPR, alongside removed or restructured topics such as outdated MapReduce coverage. It also notes which chapters saw major rewrites versus minor polish. Reach for it when you want to know exactly what's different before deciding whether to revisit chapters you've already read.

## References and Further Reading
`book:9781098119065/preface01.html#id587` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains that the book draws heavily on existing talks, papers, blogs, and code, condensing key ideas while citing original sources throughout. It notes that each chapter's citations offer deeper exploration and are mostly free online, with the ebook providing clickable and archived links. It also advises using search engines or Google Scholar to locate broken or print-only references, and points to a GitHub repository maintaining current links. Reach for it when you want to track down original sources, verify a citation, or find a working link after one has broken.

## Conventions Used in This Book
`book:9781098119065/preface01.html#id588` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This short passage explains the typographic scheme the author uses throughout the book, clarifying how italics, constant width, bold, and italic-constant-width text each signal different kinds of content, from new terminology to literal commands and placeholder values. It also notes the visual markers used for general notes versus warnings. Reach for it when you need a quick refresher on what a particular font style or margin icon is meant to convey elsewhere in the text.

## O’Reilly Online Learning
`book:9781098119065/preface01.html#id589` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This brief section introduces O'Reilly Media's background and its online learning platform, describing how the publisher has offered training and expertise for over four decades. It mentions the range of formats available, including live courses, learning paths, interactive coding exercises, and content from many publishers, along with a link for further details. Reach for it when you want to know what O'Reilly's platform offers beyond the book itself.

## How to Contact Us
`book:9781098119065/preface01.html#id590` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This short section lists the publisher's contact details, including phone numbers, fax, email, and postal address for questions about the book. It also points readers to the dedicated web page for errata and supplementary materials, plus O'Reilly's general site and social channels. Reach for it when you need to get in touch with the publisher directly or track down updates and corrections related to the text.

## Acknowledgments
`book:9781098119065/preface01.html#id591` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section thanks the many reviewers, colleagues, and contributors whose feedback shaped both editions, alongside the funding bodies and companies who financially supported the authors' writing time. It also credits the vast body of external references drawn upon and notes that Chris Riccomini joined as coauthor for the second edition. Reach for it when you're curious about who influenced the book's content or how its writing was funded and supported.

## 1. Trade-Offs in Data Systems Architecture
`book:9781098119065/ch01.html#ch_tradeoffs` · claude · 2026-07-12

Frames the vocabulary and trade-off axes used through the rest of the book: OLTP vs. OLAP (point queries vs. aggregate scans), systems of record vs. derived data (caches, indexes, materialized views), data warehouses/ETL/ELT vs. data lakes for feeding analysts and data scientists, cloud services vs. self-hosting (and cloud-native patterns like object storage, storage/compute disaggregation, multitenancy, serverless), microservices vs. single-node/monolith deployments, HPC/supercomputing vs. cloud computing, and legal/ethical constraints like GDPR's right to erasure and data minimization. Reach for this chapter when you're deciding at a high level how to architect a data platform -- e.g., whether to buy a managed cloud database or run your own, whether to split services and databases per team, or when analytics workloads justify a separate warehouse/lake -- rather than when you need implementation-level detail on any single technique.

## Operational Versus Analytical Systems
`book:9781098119065/ch01.html#sec_introduction_analytics` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section distinguishes operational systems, which handle real-time reads and writes for applications and end users, from analytical systems, which serve business analysts and data scientists exploring aggregated historical data. It traces how data warehouses, ETL/ELT, and data lakes evolved to separate these workloads, and closes by contrasting systems of record with derived data systems, clarifying how data flows and gets duplicated across an organization's infrastructure. Reach for it when you need to explain why an organization maintains separate databases for transactions versus reporting, or when designing pipelines that move data between operational sources and analytical destinations.

## Cloud Versus Self-Hosting
`book:9781098119065/ch01.html#sec_introduction_cloud` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section weighs building software in-house against buying or renting it, mapping out a spectrum from bespoke self-hosted systems to fully managed cloud offerings. It examines cost, control, expertise, and vendor lock-in trade-offs, then explains how cloud native architectures layer higher-level services atop object storage and disaggregate compute from storage. It closes by describing how DevOps and SRE practices have reshaped operational responsibilities in this cloud-driven landscape. Reach for it when deciding whether to self-host, use IaaS, or adopt managed cloud services for a data system.

## Distributed Versus Single-Node Systems
`book:9781098119065/ch01.html#sec_introduction_distributed` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section contrasts single-node and distributed setups, listing motivations for spreading work across machines—scalability, fault tolerance, latency, elasticity, legal residency, sustainability—alongside the costs of doing so, such as network failures, added latency, and harder troubleshooting. It also surveys microservices, serverless computing, and how supercomputing architectures differ from cloud-native distributed systems in priorities and design. Reach for it when deciding whether an architecture genuinely needs multiple machines or services, or when weighing microservices, serverless, or HPC-style approaches against a simpler single-node design.

## Data Systems, Law, and Society
`book:9781098119065/ch01.html#sec_introduction_compliance` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explores how privacy law, ethics, and social impact shape data system design beyond pure engineering concerns. It discusses regulations like GDPR and the EU AI Act, tensions between immutable architectures and erasure rights, data minimization versus stockpiling, and business compliance standards like PCI and SOC 2. It also touches on real safety risks when sensitive data falls into the wrong hands. Reach for it when you need to weigh legal, ethical, and societal responsibilities alongside technical architecture decisions.

## Summary
`book:9781098119065/ch01.html#id592` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary recaps the chapter's key trade-offs: OLTP versus OLAP systems and their associated warehouses and lakes, cloud versus self-hosted infrastructure, single-machine versus distributed architectures, and the influence of privacy law on system design. It stresses that none of these choices has a universally correct answer, only context-dependent trade-offs, and previews later chapters covering storage engines and distributed systems in depth. Reach for it when you want a quick recap of the chapter's core distinctions before moving into more detailed later chapters.

## 2. Defining Nonfunctional Requirements
`book:9781098119065/ch02.html#ch_nonfunctional` · claude · 2026-07-12

Uses a Twitter-style home-timeline case study (fan-out on write vs. polling, materialized views, celebrity-post handling) to ground vocabulary you'll reuse constantly: response time vs. latency vs. service time, percentiles (p50/p99/p999) and why averages mislead, tail-latency amplification across parallel backend calls, and SLO/SLA framing. It also covers fault tolerance (hardware vs. correlated software faults, redundancy, chaos engineering, blameless postmortems), scalability (linear scaling, shared-memory/shared-disk/shared-nothing architectures, load parameters), and maintainability (operability, simplicity/abstraction, evolvability). Reach for this chapter when you need precise terminology to write an SLO, decide whether an architecture needs to scale out, or explain why p99 latency matters more than the mean during a design review or incident postmortem.

## Case Study: Social Network Home Timelines
`book:9781098119065/ch02.html#sec_introduction_twitter` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section walks through building a Twitter-like home timeline feature, contrasting a naive relational query joining posts and follows with a materialized, push-based approach where posts are fanned out to followers' precomputed timeline caches. It quantifies the tradeoffs using realistic numbers on posting rates, follower counts, and polling loads, then discusses edge cases like celebrity accounts with millions of followers and users following excessive accounts. Reach for it when you need a worked example showing how derived data and materialized views resolve read/write scaling tradeoffs in a concrete system.

## Describing Performance
`book:9781098119065/ch02.html#sec_introduction_percentiles` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how response time and throughput characterize performance, and how queueing under heavy load can push a system into a metastable overload cycle involving retries, backoff, and load shedding. It distinguishes latency, service time, and queueing delay, then shows why medians and tail percentiles (p95, p99, p999) better capture user experience than averages, especially given tail latency amplification across backend calls and its role in SLOs/SLAs. Reach for it when you need to define, measure, or troubleshoot response-time behavior, percentile targets, or overload-related failures in a service.

## Reliability and Fault Tolerance
`book:9781098119065/ch02.html#sec_introduction_reliability` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains what it means for a system to keep working correctly despite things going wrong, distinguishing localized faults from system-wide failures and describing redundancy, fault injection, and chaos engineering as tolerance strategies. It surveys hardware and software fault causes, then turns to human factors, arguing that operator mistakes reflect organizational and sociotechnical issues rather than individual blame, illustrated by real-world consequences like the Post Office Horizon scandal. Reach for it when you need to justify design choices around redundancy, failure handling, or incident response culture in a system you're architecting or reviewing.

## Scalability
`book:9781098119065/ch02.html#sec_introduction_scalability` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains scalability as a system's capacity to handle growing load, cautioning against premature optimization for hypothetical scale. It covers how to characterize load through throughput and statistical patterns, then contrasts vertical scaling, shared-disk setups, and shared-nothing distributed architectures, noting their tradeoffs in cost and complexity. It closes with principles favoring decomposable components and appropriate simplicity over one-size-fits-all designs. Reach for it when you're deciding how a growing application should handle increased traffic or data volume and choosing between scaling architectures.

## Maintainability
`book:9781098119065/ch02.html#sec_introduction_maintainability` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section defines maintainability as the ongoing effort of keeping software running, understandable, and adaptable long after its initial build, since every system eventually becomes legacy. It breaks this into three pillars: operability, meaning good tooling, monitoring, and predictable behavior that ease day-to-day operations; simplicity, achieved through abstraction to tame accidental complexity; and evolvability, the capacity to safely change a system as requirements shift, aided by loose coupling and reversible decisions. Reach for it when you need to justify design choices around automation, abstraction layers, or migration strategy for long-lived systems.

## Summary
`book:9781098119065/ch02.html#sec_introduction_summary` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together the chapter's four nonfunctional themes: performance, reliability, scalability, and maintainability, revisiting the social network timeline case study and the metrics used to quantify load, latency, and SLAs. It recaps fault-tolerance strategies for hardware and software failures, blameless postmortems for human error, and notes that maintainability rests on managing complexity and using well-understood abstractions, which later chapters will elaborate. Reach for it when you want a quick recap of the chapter's core concepts or need to locate the extensive reference list for further reading.

## 3. Data Models and Query Languages
`book:9781098119065/ch03.html#ch_datamodels` · claude · 2026-07-12

Compares the relational, document, graph (property graph and RDF/triple-store), event-sourcing/CQRS, and DataFrame data models, working through normalization vs. denormalization trade-offs, one-to-many/many-to-many modeling, star/snowflake/OBT analytics schemas, and query languages including SQL (with recursive CTEs), MongoDB's aggregation pipeline, Cypher, SPARQL, Datalog, and GraphQL. Reach for this when choosing a data model for a new service or schema redesign: use documents for tree-shaped one-to-many data needing storage locality (user profiles, resumes), switch to graphs when relationships are highly interconnected and require variable-length traversals (social/knowledge graphs, recommendation-style queries), use event sourcing/CQRS when you need an auditable append-only log with multiple read-optimized materialized views, and use DataFrames/matrices when preparing tabular data for ML or numerical/scientific computing. Also useful when deciding whether to denormalize for read performance versus normalize for write consistency, or when evaluating GraphQL versus REST/gRPC for client-facing APIs.

## Relational Versus Document Models
`book:9781098119065/ch03.html#sec_datamodels_history` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section contrasts the relational and document approaches to structuring data, tracing SQL's dominance since Codd's 1970 proposal through NoSQL's rise and the current blending of both models. It examines the object-relational mismatch, ORM tradeoffs, one-to-many versus many-to-many relationships, normalization versus denormalization decisions, star and snowflake analytics schemas, and schema-on-read versus schema-on-write flexibility. Reach for it when deciding whether your application's data shapes and query patterns favor a document store, a relational schema, or some hybrid combination of both.

## Graph-Like Data Models
`book:9781098119065/ch03.html#sec_datamodels_graph` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains why highly interconnected, many-to-many data is often better modeled as a graph of vertices and edges rather than forced into relational or document schemas, using a family/location example to illustrate. It contrasts the property graph and triple store models, then surveys how to query such data through Cypher, SPARQL, Datalog, recursive SQL common table expressions, and GraphQL, highlighting their differing expressiveness, verbosity, and use cases like client-driven API queries versus recursive traversals. Reach for it when you need to choose a data model or query language for densely connected records, such as social networks, hierarchies, or client-facing APIs requiring flexible nested queries.

## Event Sourcing and CQRS
`book:9781098119065/ch03.html#sec_datamodels_events` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains an alternative to querying data in its original written form: recording every change as an immutable, timestamped event and deriving separate read-optimized views from that log. It introduces event sourcing (events as source of truth) and CQRS (segregating write and read models), using a conference booking example, and outlines benefits like reproducibility, auditability, and flexible view creation, alongside challenges such as GDPR deletion, non-deterministic external data, and side-effect handling during reprocessing. Reach for it when you're designing a system with complex, evolving query needs and want to separate how data is written from how it's read and displayed.

## DataFrames, Matrices, and Arrays
`book:9781098119065/ch03.html#sec_datamodels_dataframes` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces DataFrames and array-based models used mainly in analytics and scientific computing rather than transaction processing. It explains how tools like Pandas, R, and Spark let users reshape and filter data imperatively, and how relational-style records often get converted into sparse matrices—using tricks like one-hot encoding—for feeding machine learning algorithms. It also mentions specialized array databases and financial time-series uses. Reach for it when you need to understand how tabular data gets transformed into numeric matrices for ML or scientific analysis.

## Summary
`book:9781098119065/ch03.html#id66` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing section recaps the chapter's survey of data models, contrasting the enduring relational model with document, graph, and DataFrame approaches, each suited to different relationship patterns and use cases. It notes how these models increasingly borrow features from one another, discusses event sourcing and CQRS for handling append-only logs, and touches on schema flexibility plus niche models like genome search, ledgers, and full-text search. Reach for it when you want a condensed refresher on the chapter's models and their tradeoffs before moving into implementation details in the following chapter.

## 4. Storage and Retrieval
`book:9781098119065/ch04.html#ch_storage` · claude · 2026-07-12

Explains how storage engines actually work under the hood so you can pick and tune one: log-structured engines (memtables, SSTables, LSM-trees, Bloom filters, size-tiered vs. leveled compaction) used by RocksDB/Cassandra/HBase/ScyllaDB vs. update-in-place B-trees with write-ahead logs used by most relational databases, plus the read/write/space tradeoffs (random vs. sequential I/O, SSD garbage collection) that decide which wins for a given workload. Covers column-oriented storage for analytics (Parquet/ORC, compression via bitmap and run-length encoding, sort order, vectorized/compiled query execution, materialized views and data cubes) and the modern disaggregated warehouse stack (query engine, storage format, table format like Iceberg/Delta, data catalog). Also covers indexes beyond single-key lookups: multidimensional/geospatial indexes (R-trees, space-filling curves), full-text search (inverted indexes, trigrams, Levenshtein automata), and vector embeddings/ANN indexes (flat, IVF, HNSW) for semantic search. Reach for this chapter when choosing between OLTP vs. OLAP storage engines, diagnosing read/write throughput or compaction tuning issues, or deciding among B-tree, LSM, columnar, geospatial, full-text, or vector index types for a specific query pattern.

## Storage and Indexing for OLTP
`book:9781098119065/ch04.html#sec_storage_oltp` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how OLTP storage engines organize data for fast key-based access, starting from a naive append-only log and building toward hash indexes, sorted SSTables, and LSM-tree structures using memtables, compaction, and Bloom filters. It then contrasts these log-structured approaches with B-trees, covering page splitting, write-ahead logging, and variants, before comparing read/write throughput, amplification, and disk usage. It closes by discussing secondary indexes, clustered versus heap storage, and in-memory database designs. Reach for it when you need to choose or reason about an indexing and storage engine strategy for a transactional database, weighing trade-offs between LSM-trees, B-trees, and in-memory approaches.

## Data Storage for Analytics
`book:9781098119065/ch04.html#sec_storage_analytics` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how analytical systems store and query large datasets, contrasting cloud and open source warehouses that split query engines, storage formats, table formats, and catalogs into separate components. It explains column-oriented storage, compression via bitmap encoding, sort order effects, and log-structured writes, then covers query execution through compilation versus vectorized processing, finishing with materialized views and OLAP data cubes for precomputed aggregates. Reach for it when you need to understand tradeoffs in warehouse architecture, columnar layouts, execution strategies, or aggregate caching for analytical workloads.

## Multidimensional and Full-Text Indexes
`book:9781098119065/ch04.html#sec_storage_multidimensional` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how to query across several attributes or dimensions at once, beyond the single-key range queries B-trees and LSM-trees support. It covers concatenated and multidimensional indexes like R-trees for geospatial and multi-attribute data, inverted indexes and n-grams for full-text search, and vector embeddings with flat, IVF, and HNSW indexes for semantic similarity search used in AI applications like retrieval-augmented generation. Reach for it when you need to design or choose indexing structures for spatial queries, keyword search, typo-tolerant matching, or semantic similarity search over embeddings.

## Summary
`book:9781098119065/ch04.html#id95` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing section recaps how storage engines handle writing and retrieving data, contrasting OLTP systems built for many small, fast reads and writes against analytical systems built for scanning huge volumes with column-oriented, compressed layouts. It reviews log-structured versus update-in-place index designs, then touches on multidimensional and full-text indexes plus vector databases for semantic search. It closes by framing this knowledge as groundwork for evaluating and tuning real database engines. Reach for it when you want a concise recap of storage-engine tradeoffs before choosing or tuning a database.

## 5. Encoding and Evolution
`book:9781098119065/ch05.html#ch_encoding` · claude · 2026-07-12

Covers encoding formats (JSON/XML/CSV plus binary schema-driven Protocol Buffers and Avro, and briefly MessagePack, Thrift, ASN.1) and exactly how each handles adding/removing/renaming fields while preserving backward and forward compatibility during rolling upgrades. Reach for this when you need to pick a serialization format for a schema that will change over time, design safe database schema migrations, version REST/RPC/gRPC APIs, or reason about compatibility in event-driven systems (Kafka-style schema registries, message brokers, actor frameworks like Akka/Orleans); it also covers service discovery/load balancing/service meshes and durable-execution workflow engines (Temporal, Restate) for multi-step transactional service calls.

## Formats for Encoding Data
`book:9781098119065/ch05.html#sec_encoding_formats` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys the range of techniques for translating in-memory data structures into byte sequences for storage or transmission, and back again. It contrasts language-specific serialization libraries, textual formats like JSON, XML, and CSV, and their binary offshoots, with schema-driven binary encodings such as Protocol Buffers and Avro, examining how each handles compactness, human-readability, and schema evolution over time. Reach for it when you need to choose or evaluate a serialization format and want to understand the tradeoffs around compatibility, size, and tooling.

## Modes of Dataflow
`book:9781098119065/ch05.html#sec_encoding_dataflow` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys the various routes through which encoded data moves between processes: databases, where writers and readers may run different code versions and data outlives the applications that created it; RPC and REST-based services, including their compatibility rules, IDLs, load balancing, and service discovery mechanisms; durable execution frameworks and workflow engines that coordinate multistep processes reliably; and event-driven systems using message brokers or actor frameworks for asynchronous, decoupled communication. Reach for it when you need to understand which compatibility guarantees matter for a particular communication pattern, or when choosing among databases, service APIs, workflow orchestration, and messaging for moving data between independently evolving processes.

## Summary
`book:9781098119065/ch05.html#id405` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing section recaps the tradeoffs among encoding formats—language-specific, textual, and schema-driven binary—and explains why rolling upgrades require data to stay both backward and forward compatible as different code versions run simultaneously. It ties these compatibility concerns to three concrete dataflow patterns: databases, RPC/REST APIs, and event-driven messaging, showing how encoding choices ripple through each. Reach for it when you want a quick recap of the chapter's core arguments before deciding which encoding scheme fits your evolving, multi-version deployment.

## 6. Replication
`book:9781098119065/ch06.html#ch_replication` · claude · 2026-07-12

Covers the three replication families every distributed-database design decision reduces to: single-leader (sync vs. async followers, failover mechanics, WAL shipping vs. logical/row-based log replication, read-scaling and its read-your-writes/monotonic-reads/consistent-prefix consistency hazards), multi-leader (geo-distributed and offline/local-first sync engines, replication topologies, and conflict resolution via LWW, manual merge, or CRDTs/OT), and leaderless Dynamo-style systems (quorum reads/writes with the w+r>n condition, read repair, hinted handoff, anti-entropy, and version vectors for detecting concurrent writes). Reach for this chapter when choosing a replication strategy for a new distributed datastore, diagnosing stale-read or lost-update bugs in an existing replicated system, designing a multi-region or offline-capable/local-first application, or building a sync engine or CRDT-based conflict resolution scheme.

## Single-Leader Replication
`book:9781098119065/ch06.html#sec_replication_leader` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains the leader-based replication model, in which one designated node accepts all writes and streams changes to followers who serve reads. It covers synchronous versus asynchronous replication trade-offs, methods for bootstrapping new followers, handling follower and leader outages including failover risks like split brain, and different log implementations (statement-based, WAL shipping, logical/row-based). It also examines replication lag anomalies—stale reads, time moving backward, and causality violations—along with mitigation strategies. Reach for it when you need to understand how leader-based replicas stay in sync, choose between consistency and availability trade-offs, or diagnose stale-read bugs caused by asynchronous replication lag.

## Multi-Leader Replication
`book:9781098119065/ch06.html#sec_replication_multi_leader` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how databases can permit writes on multiple nodes at once rather than routing everything through a single leader, examining geo-distributed deployments and sync engines for offline-first or collaborative apps. It compares topologies for propagating updates between leaders, weighs performance, fault tolerance, and consistency trade-offs against single-leader setups, and surveys strategies for handling conflicting concurrent writes, from avoidance and last-write-wins to manual resolution and automatic algorithms like CRDTs and operational transformation. Reach for it when you need to decide whether a multi-leader or sync-engine architecture suits your application and how to handle the resulting write conflicts.

## Leaderless Replication
`book:9781098119065/ch06.html#sec_replication_leaderless` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains leaderless replication, where clients or coordinators write directly to multiple replicas without a designated leader ordering operations. It covers how systems like Dynamo, Riak, Cassandra, and ScyllaDB handle node outages through read repair, hinted handoff, and anti-entropy, and it examines quorum reads/writes, their limitations, staleness monitoring, multi-region operation, and detecting concurrent writes via version vectors. Reach for it when you need to understand how Dynamo-style databases achieve availability and consistency tradeoffs without a single point of coordination, or when designing conflict resolution for concurrent writes.

## Summary
`book:9781098119065/ch06.html#id156` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section recaps the chapter's exploration of why data is copied across multiple machines, covering the motivations for doing so (availability, durability, offline access, latency, and scalability), and reviews the three replication architectures examined: single-leader, multi-leader, and leaderless. It also revisits synchronous versus asynchronous trade-offs, consistency guarantees like read-after-write and monotonic reads, and conflict-resolution techniques such as version vectors and CRDTs, while flagging that full-copy replication assumptions will be revisited through sharding. Reach for it when you want a condensed refresher on replication's goals, mechanisms, and consistency trade-offs before moving into partitioning topics.

## 7. Sharding
`book:9781098119065/ch07.html#ch_sharding` · claude · 2026-07-12

Covers splitting a dataset across nodes when a single machine can't hold the data or write throughput: key-range sharding (sorted shards, good for range scans, but hot spots on sequential keys like timestamps) versus hash sharding (uniform load via hash-mod-N, fixed-shard-count, hash-range, or consistent hashing schemes like Cassandra's, rendezvous, or jump hashing), plus rebalancing tradeoffs, hot-key mitigation (key salting, heat management), request routing via ZooKeeper/etcd/gossip, and local versus global secondary indexes (document-partitioned vs. term-partitioned) with their read/write tradeoffs. Reach for this chapter when designing how to distribute a large OLTP or key-value dataset across a cluster, choosing between range- and hash-based partitioning strategies, planning shard rebalancing/routing infrastructure, or deciding how to index sharded data (e.g., building on DynamoDB, Cassandra, MongoDB, CockroachDB, or a custom sharded store).

## Pros and Cons of Sharding
`book:9781098119065/ch07.html#sec_sharding_reasons` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section weighs sharding as a scalability mechanism, splitting large data volumes and write loads across multiple machines when a single node can't cope. It notes that unlike replication, sharding is costly to introduce and reverse, complicates partition key choices, secondary indexes, joins, and cross-shard transactions, and can even apply within one machine to exploit multiple CPU cores or NUMA layouts. Reach for it when deciding whether your write throughput or data size genuinely justifies partitioning, and weighing the tradeoffs before committing to a sharding scheme.

## Sharding for Multitenancy
`book:9781098119065/ch07.html#sec_sharding_multitenancy` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how SaaS and cloud systems often shard data by customer, giving each tenant its own shard or grouping small ones together. It outlines benefits like resource and permission isolation, cell-based fault containment, per-tenant backup, regulatory compliance, data residency, and staged schema rollouts, alongside challenges such as oversized tenants, overhead from many small tenants, and cross-tenant querying difficulties. Reach for it when designing or evaluating a multitenant architecture and deciding how to isolate and scale customer data.

## Sharding of Key-Value Data
`book:9781098119065/ch07.html#sec_sharding_key_value` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how databases split large datasets across multiple nodes so both storage and query load scale roughly linearly, while avoiding skew and hot spots on individual shards or keys. It contrasts key-range sharding, which preserves ordering and enables efficient scans but risks hot shards, with hash-based approaches (fixed shard counts, hash ranges, consistent hashing) that spread writes more evenly at the cost of range-query efficiency. It also covers rebalancing strategies, techniques for mitigating hot keys, and the tradeoffs between automatic and manual shard management. Reach for it when you need to choose a partitioning strategy, diagnose uneven load across nodes, or plan how a cluster should grow, shrink, or handle celebrity-style hot keys.

## Request Routing
`book:9781098119065/ch07.html#sec_sharding_routing` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how clients or services locate the correct node holding a given key once data is sharded, comparing this to service discovery for stateless services. It outlines three routing strategies—contacting any node, using a dedicated routing tier, or making clients shard-aware—and the challenges of coordinating shard assignments, propagating changes, and handling in-flight requests during rebalancing. It also surveys real systems' approaches, from ZooKeeper-based coordination to Riak's gossip protocol, and notes DNS's role in locating nodes themselves. Reach for it when you need to decide how queries get directed to the node actually owning a particular shard.

## Sharding and Secondary Indexes
`book:9781098119065/ch07.html#sec_sharding_secondary_indexes` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how databases handle secondary indexes across sharded data, contrasting local (document-partitioned) indexes, where each shard maintains indexes only for its own records, with global (term-partitioned) indexes, where index entries themselves are distributed by term across shards. It weighs trade-offs: local indexes simplify writes but require scatter-gather reads across all shards, while global indexes speed single-term lookups but complicate multi-term queries and writes, often needing distributed transactions or accepting staleness. Real-world systems like MongoDB, Cassandra, Elasticsearch, DynamoDB, and CockroachDB are cited as examples of each approach. Reach for it when you need to design or evaluate how search queries and filters will perform across a partitioned database.

## Summary
`book:9781098119065/ch07.html#id173` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap contrasts the two core sharding strategies, key-range partitioning versus hashing, weighing their tradeoffs around hotspots, rebalancing, and range-query efficiency. It also revisits how partition keys combine with sort keys, how queries get routed with help from a coordination service, and how local versus global secondary indexes affect read and write costs across shards. Reach for it when you need a quick refresher on the chapter's main tradeoffs before deciding how to shard your own dataset.

## 8. Transactions
`book:9781098119065/ch08.html#ch_transactions` · claude · 2026-07-12

Covers ACID semantics (atomicity, isolation, durability) and the concurrency bugs weak isolation levels leave open — dirty reads/writes, read skew, lost updates, write skew, phantoms — with concrete mechanisms like MVCC/snapshot isolation, row locks, and compare-and-set. Then walks the three practical routes to full serializability (single-threaded serial execution with stored procedures, two-phase locking, and serializable snapshot isolation/SSI) plus distributed atomic commit via two-phase commit (2PC/XA), its coordinator-failure and lock-holding pitfalls, and why exactly-once messaging usually doesn't need it. Reach for this chapter when you're picking an isolation level for a real workload, debugging a race-condition bug in production (e.g. lost updates or write skew in a booking/inventory system), or deciding whether a distributed transaction, sharded serializable database, or idempotent retry pattern is the right tool for cross-node atomicity.

## What Exactly Is a Transaction?
`book:9781098119065/ch08.html#sec_transactions_overview` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces transactions as a decades-old mechanism for grouping operations with reliable guarantees, tracing their origin in System R through the NoSQL rejection of them and the NewSQL revival that proves scalability isn't incompatible with strong guarantees. It then unpacks ACID piece by piece, showing how atomicity handles partial failure, consistency reflects application invariants, isolation guards against concurrent interference, and durability withstands crashes despite disks and fsync being surprisingly unreliable. Finally it distinguishes single-object from multi-object operations and discusses why retrying aborted transactions is useful but tricky. Reach for it when you need a grounded refresher on what ACID guarantees actually mean in practice, or when deciding whether your application truly requires multi-object transactional support.

## Weak Isolation Levels
`book:9781098119065/ch08.html#sec_transactions_isolation_levels` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys the isolation guarantees databases offer short of full serializability, explaining why race conditions are hard to test for and costly when they slip through. It walks through read committed and its prevention of dirty reads and writes, snapshot isolation via multiversion concurrency control and its visibility rules, and the lost-update, write-skew, and phantom anomalies these levels still permit, along with mitigations like atomic operations, locking, and materializing conflicts. Reach for it when you need to choose or debug an isolation level for a database transaction and understand exactly which concurrency anomalies it does or doesn't prevent.

## Serializability
`book:9781098119065/ch08.html#sec_transactions_serializability` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains why serializable isolation is the ideal but rare choice for handling concurrency, then surveys the three practical implementation strategies: running transactions strictly one at a time using stored procedures and sharding, applying two-phase locking with predicate and index-range locks, and using optimistic serializable snapshot isolation that detects conflicts at commit time. It weighs the tradeoffs each approach makes between throughput, latency predictability, and abort rates. Reach for it when you need to choose or troubleshoot a mechanism guaranteeing correct concurrent transaction behavior.

## Distributed Transactions
`book:9781098119065/ch08.html#sec_transactions_distributed` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how transactions spanning several nodes must all commit or all abort, and introduces two-phase commit as the classic algorithm coordinating a transaction manager and participants through prepare and commit phases. It contrasts database-internal distributed transactions with heterogeneous ones using XA, highlighting the danger of in-doubt transactions holding locks after coordinator failure, and closes by showing that exactly-once message processing can often be achieved without full distributed transactions, via idempotent message IDs stored in the database. Reach for it when you need to understand how atomicity is coordinated across multiple database nodes or systems, why XA-style distributed transactions cause operational trouble, or how to design reliable message processing without relying on them.

## Summary
`book:9781098119065/ch08.html#id226` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary distills the chapter's argument: transactions let applications ignore many concurrency and fault scenarios by collapsing errors into a simple abort-and-retry, though simple single-record access patterns may not need them. It recaps the isolation levels and the anomalies each prevents (dirty reads, read skew, phantom reads, lost updates, write skew), then reviews three routes to serializability—serial execution, two-phase locking, and serializable snapshot isolation—before covering distributed atomicity via two-phase commit and its problems, noting idempotence as an alternative path to exactly-once effects. Reach for it when you want a quick refresher on isolation guarantees, race conditions, or the tradeoffs among serializability techniques and distributed commit protocols.

## 9. The Trouble with Distributed Systems
`book:9781098119065/ch09.html#ch_distributed` · claude · 2026-07-12

Covers the failure modes that make distributed systems fundamentally harder than single-node software: unreliable asynchronous networks (unbounded delays, TCP's limits, timeout tuning, network partitions), unreliable clocks (time-of-day vs. monotonic clocks, NTP drift and jumps, why last-write-wins timestamp ordering silently drops data, Spanner's TrueTime confidence-interval trick), and process pauses (GC stalls, VM suspension, scheduling) that break naive lease/lock assumptions. Also introduces fencing tokens to make distributed locks safe against zombies, quorum-based decision making, Byzantine vs. crash-stop/crash-recovery system models, and safety-vs-liveness properties. Reach for this chapter when designing timeout/failure-detection logic, implementing distributed locks or leader leases, choosing conflict-resolution strategies (LWW) for multi-leader or leaderless replication, or reasoning about what guarantees an algorithm can actually make under partial failure.

## Faults and Partial Failures
`book:9781098119065/ch09.html#sec_distributed_partial_failure` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section contrasts the predictable, deterministic behavior of single-machine software with the messy unpredictability of multi-node systems connected over networks. It explains that single computers tend to fail completely rather than partially, whereas distributed systems suffer partial failures where some components break unpredictably while others keep functioning normally. It argues that embracing and testing for these nondeterministic failures is what enables genuine fault tolerance and reliability gains. Reach for it when you need to understand why distributed systems behave so differently from single-node applications and why anticipating partial failure matters.

## Unreliable Networks
`book:9781098119065/ch09.html#sec_distributed_networks` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains why networks connecting shared-nothing machines cannot guarantee delivery or timing, examining how packet loss, delays, and crashes are indistinguishable from the sender's viewpoint. It covers TCP's partial reliability, real-world evidence of network faults, the difficulty of detecting dead nodes, and why timeouts must be tuned experimentally rather than derived from fixed formulas, given queueing and the packet-switched, dynamically shared nature of datacenter and internet infrastructure versus circuit-switched alternatives. Reach for it when you need to justify timeout choices, design failure detection, or explain why distributed protocols must tolerate arbitrary message loss and delay rather than assuming dependable delivery.

## Unreliable Clocks
`book:9781098119065/ch09.html#sec_distributed_clocks` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains why clocks in distributed systems can't be trusted the way we intuitively expect, distinguishing time-of-day clocks from monotonic clocks and detailing sources of drift, misconfiguration, and synchronization error via NTP or PTP. It then explores consequences: unsafe timestamp-based event ordering and last-write-wins conflict resolution, the value of expressing clock readings as confidence intervals (as in Spanner's TrueTime), and how process pauses from garbage collection, VM suspension, or I/O can invalidate lease-based leadership assumptions. Reach for it when you're debugging ordering anomalies, evaluating whether timestamps are safe for conflict resolution, designing leader-election leases, or trying to understand clock skew and unexpected pauses affecting distributed correctness.

## Knowledge, Truth, and Lies
`book:9781098119065/ch09.html#sec_distributed_truth` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how nodes in a distributed system can never be fully certain of each other's state, and how majority quorums, distributed locks and leases, fencing tokens, and Byzantine fault considerations help systems act reliably despite that uncertainty. It then introduces formal system models (synchronous, partially synchronous, asynchronous; crash-stop, crash-recovery, Byzantine), distinguishes safety from liveness properties, and surveys verification techniques including formal methods, model checking, fault injection, and deterministic simulation testing. Reach for it when you need to reason rigorously about failure assumptions, locking correctness, or how to test and verify a distributed algorithm's guarantees.

## Summary
`book:9781098119065/ch09.html#id260` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary distills the chapter's core message: distributed systems must cope with unreliable networks, drifting or jumping clocks, and processes that pause unpredictably, all without shared memory or a single source of truth. It stresses that detecting failures via timeouts is imperfect, that single-node systems avoid these headaches but sacrifice fault tolerance and low latency, and that reliability comes at a cost engineers usually decline to pay. Reach for it when you want a concise recap of why partial failures are unavoidable before moving into algorithmic solutions.

## 10. Consistency and Consensus
`book:9781098119065/ch10.html#ch_consistency` · claude · 2026-07-12

Defines linearizability precisely (recency guarantee, not to be confused with serializability) and walks through which replication schemes can or can't provide it, then covers distributed ID generation (autoincrement, UUIDs, Snowflake-style, Lamport timestamps, hybrid logical clocks, timestamp oracles) before showing that CAS, locks/leases, uniqueness constraints, shared logs/total order broadcast, atomic commit, and fetch-and-add are all equivalent to consensus. Reach for this chapter when you need to reason about leader election and split-brain prevention, design a fault-tolerant unique-ID or lock service, decide whether ZooKeeper/etcd/Consul (or Raft/Paxos/Viewstamped Replication/Zab directly) are the right tool, or explain why quorum reads/writes in Dynamo-style systems aren't actually linearizable. Also useful as a grounded rebuttal to CAP-theorem hand-waving when discussing availability tradeoffs during network partitions.

## Linearizability
`book:9781098119065/ch10.html#sec_consistency_linearizability` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section defines linearizability as the guarantee that a replicated system behaves like a single, up-to-date copy of data, illustrating recency violations through examples and diagrams before contrasting it with serializability. It surveys practical uses—leader election, uniqueness constraints, and cross-channel timing—then examines which replication strategies can actually deliver this property and at what cost, including CAP theorem trade-offs and inherent latency penalties from network delay uncertainty. Reach for it when you need to decide whether your system truly requires strong recency guarantees, or when evaluating why a replication scheme sacrifices linearizability for availability or speed.

## ID Generators and Logical Clocks
`book:9781098119065/ch10.html#sec_consistency_logical` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how systems assign unique, ordered identifiers to records across nodes, contrasting single-node autoincrementing counters with distributed alternatives like sharded IDs, preallocated blocks, random UUIDs, and timestamp-based schemes. It then introduces logical clocks, particularly Lamport clocks and hybrid logical clocks, explaining how they preserve causal ordering without relying on precise physical time, and touches on vector clocks and the limits of these approaches for building fault-tolerant, linearizable ID generators or constraints. Reach for it when designing a distributed system that must generate unique, causally or fully ordered identifiers and you need to understand the trade-offs between compactness, ordering guarantees, and fault tolerance.

## Consensus
`book:9781098119065/ch10.html#sec_consistency_consensus` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains consensus as the general problem of getting nodes to agree on a value despite failures, showing how single-value consensus, compare-and-set, shared logs, fetch-and-add, and atomic commitment are all mathematically equivalent formulations. It walks through the properties (agreement, integrity, validity, termination) these algorithms must satisfy, discusses real algorithms like Raft, Paxos, and Zab, their tradeoffs and failure modes, and closes by describing coordination services such as ZooKeeper and etcd that expose consensus for locking, leader election, and service discovery. Reach for it when you need to understand how distributed systems safely elect leaders, implement fault-tolerant locks or unique constraints, replicate logs consistently, or decide whether to build atop a coordination service instead of rolling your own consensus protocol.

## Summary
`book:9781098119065/ch10.html#id288` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary recaps linearizability as the guarantee that replicated data behaves like a single copy with atomic operations, useful for up-to-date reads and race resolution but costly under network delay. It ties this to ID generation and logical clocks, then shows how consensus algorithms like Raft and Paxos generalize single-leader replication with automatic failover, underpinning locks, uniqueness constraints, atomic commits, and shared logs, while noting quorum costs and when weaker, leaderless consistency is preferable instead. Reach for it when you want a concise recap of how linearizability, logical clocks, and consensus relate before deciding which consistency model fits your system.

## 11. Batch Processing
`book:9781098119065/ch11.html#ch_batch` · claude · 2026-07-12

Covers batch processing from Unix pipelines (awk/sort/uniq) up through distributed frameworks: MapReduce's map-shuffle-reduce model versus dataflow engines like Spark and Flink, the shuffle algorithm underlying sort-merge joins and group-by, and distributed filesystems/object stores (HDFS, S3-compatible) plus job orchestrators (YARN, Kubernetes) and workflow schedulers (Airflow, Dagster, Prefect) for DAGs of jobs. Also surveys higher-level programming models (SQL, DataFrames, Pig/Morel) and use cases -- ETL/ELT, OLAP analytics and lakehouses, ML feature engineering/training/batch inference, graph processing (Pregel/BSP), and LLM data preprocessing -- plus patterns for pushing derived batch output safely into serving systems via streams or bulk-load. Reach for this chapter when designing or choosing a large-scale offline data pipeline, deciding between MapReduce-style and dataflow-engine architectures, implementing distributed joins/aggregations, or figuring out how to safely publish batch job output to production-facing databases.

## Batch Processing with Unix Tools
`book:9781098119065/ch11.html#sec_batch_unix` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section demonstrates analyzing web server log files using a chain of Unix commands like awk, sort, uniq, and head to count page visits, contrasting this pipeline approach with an equivalent Python script using in-memory hash tables. It examines the tradeoffs between sorting-based and in-memory aggregation strategies, noting how GNU sort handles datasets larger than memory by spilling to disk, while acknowledging that single-machine tools eventually hit scaling limits that motivate distributed processing frameworks. Reach for it when you want a concrete, low-level illustration of how simple command-line tools can perform surprisingly fast large-scale text analysis before considering heavier distributed systems.

## Batch Processing in Distributed Systems
`book:9781098119065/ch11.html#sec_batch_distributed` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section maps the components of a single-machine operating system onto distributed batch processing frameworks, treating them as distributed operating systems with filesystems, schedulers, and pipelined programs. It covers distributed filesystems and object stores, contrasting their block sizes, replication, metadata handling, and APIs, then examines job orchestration components like executors, resource managers, and schedulers, along with resource allocation trade-offs, workflow scheduling across chained jobs, and fault tolerance strategies for handling task failures and preemption. Reach for it when you need to understand how storage, scheduling, and fault recovery mechanisms underlying frameworks like Hadoop, Spark, or Kubernetes actually work together.

## Batch Processing Models
`book:9781098119065/ch11.html#id437` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section contrasts the two dominant computation models underlying batch systems: MapReduce's rigid map-sort-reduce cycle versus flexible dataflow engines like Spark and Flink that treat entire workflows as single jobs. It explains how sorting-based shuffling enables distributed joins and grouping, then surveys higher-level interfaces—SQL, Pig-like languages, and DataFrame APIs—that make these engines more accessible and efficient, while comparing them against cloud data warehouses. Reach for it when you need to understand how a distributed batch job actually moves and sorts data, choose between writing raw MapReduce-style code, SQL, or DataFrame operations, or decide whether a workload belongs in a warehouse versus a dedicated processing framework.

## Batch Use Cases
`book:9781098119065/ch11.html#sec_batch_output` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section surveys real-world applications of batch processing, covering ETL pipelines, analytical querying in lakehouse architectures, machine learning workflows including LLM data preparation, and techniques for serving precomputed derived data to production systems. It explains tradeoffs between direct database writes, streaming intermediaries, and bulk-loading approaches for getting batch output into live-serving systems. Reach for it when you need concrete examples of where batch processing fits into data engineering, analytics, ML, or when deciding how to move batch job output into production-facing databases.

## Summary
`book:9781098119065/ch11.html#id310` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section recaps the chapter's tour of batch processing, from Unix pipeline primitives through distributed frameworks built on orchestration, storage, and computation layers. It reviews MapReduce, dataflow engines like Spark and Flink, shuffle-based grouping and joins, and the rise of SQL and DataFrame interfaces for usability. It closes by listing common applications—ETL, analytics, machine learning, and feeding production systems—while previewing the shift to unbounded stream processing next. Reach for it when you want a concise recap of batch processing concepts and use cases before moving into the stream processing chapter.

## 12. Stream Processing
`book:9781098119065/ch12.html#ch_stream` · claude · 2026-07-12

Covers unbounded data processing: AMQP/JMS-style brokers versus log-based brokers like Kafka (partitioning, consumer offsets, log compaction, replaying history), change data capture and event sourcing for keeping databases/search indexes/caches in sync without dual-write race conditions, and the stream-processing layer itself — complex event processing, windowed analytics, incremental materialized view maintenance, stream-stream/stream-table/table-table joins, event-time vs. processing-time handling of stragglers, and fault-tolerance techniques (microbatching, checkpointing, transactions, idempotent writes) for exactly-once semantics. Reach for it when designing a Kafka/Kinesis-based data pipeline, deciding between CDC and dual writes for syncing derived data stores, or implementing windowed aggregations and joins over live event streams.

## Transmitting Event Streams
`book:9781098119065/ch12.html#sec_stream_transmit` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section explains how streaming systems transmit events, contrasting them with batch files that are read once and then consumed by multiple jobs. It covers messaging systems and message brokers, examining producer/consumer patterns, load balancing versus fan-out, acknowledgments and redelivery issues, and dead letter queues. It then details log-based brokers like Kafka, explaining partitioning, consumer offsets, disk usage, and the ability to replay old messages for reprocessing. Reach for it when you need to choose or design a mechanism for delivering event notifications between producers and consumers, or to understand tradeoffs between traditional brokers and log-based systems.

## Databases and Streams
`book:9781098119065/ch12.html#sec_stream_databases` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines the relationship between databases and event streams, showing how replication logs and state machine replication already treat writes as ordered events. It introduces change data capture as a way to expose a database's internal write log so derived systems like search indexes, caches, and warehouses stay synchronized, contrasting this with the race conditions and failure modes of dual writes, and compares CDC to event sourcing, log compaction, and the broader tension between mutable state and immutable event history, including its limits around deletion and privacy law. Reach for it when you're deciding how to keep multiple heterogeneous data stores consistent, evaluating CDC tooling or the outbox pattern, or weighing event sourcing against traditional mutable storage.

## Processing Streams
`book:9781098119065/ch12.html#sec_stream_processing` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section introduces stream processing as the third major option for handling event data, after writing to storage or pushing to users, and explains how it differs from batch jobs since streams never end, ruling out sorting and simple restart-based fault tolerance. It surveys applications including complex event pattern matching, analytics with windows and probabilistic algorithms, incremental materialized views, stream search, and event-driven architectures, then digs into thorny issues of event versus processing time, straggler handling, window types, stream joins, and achieving exactly-once semantics through transactions or idempotence. Reach for it when you need to design or troubleshoot a real-time processing pipeline involving windowed aggregations, joins across streams, or reliable delivery guarantees under failure.

## Summary
`book:9781098119065/ch12.html#id351` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing recap ties together the chapter's threads on continuous data handling: contrasting AMQP-style brokers with log-based ones, tracing how database changelogs via CDC or event sourcing feed derived systems, and outlining stream processing's core uses in pattern detection, windowed analytics, and materialized views. It also revisits the tricky matter of event-time versus processing-time, the three join varieties, and fault-tolerance strategies like checkpointing and idempotent writes. Reach for it when you need a condensed refresher tying broker architectures, changelog-based integration, join types, and exactly-once guarantees back together after working through the chapter's details.

## 13. A Philosophy of Streaming Systems
`book:9781098119065/ch13.html#ch_philosophy` · claude · 2026-07-12

Kleppmann's synthesis chapter for tying the whole book together around log-based dataflow: CDC/event-sourcing for data integration across heterogeneous stores, the unbundled-database framing of indexes, materialized views, and caches as derived data (federation vs. unbundling, write-path/read-path split), and end-to-end techniques for correctness without distributed transactions or 2PC/XA. Concretely covers making operations idempotent via client-generated request IDs threaded end-to-end, enforcing uniqueness/constraints via stream processors that sequentially process a single log shard, and the timeliness-vs-integrity distinction that lets coordination-avoiding systems check constraints asynchronously and use compensating transactions ('apologize later') instead of synchronous locking. Closes with auditing/self-verification ideas (Merkle trees, certificate transparency, blockchain-style Byzantine checks) for catching silent data corruption. Reach for this chapter when architecting a multi-system stack (OLTP DB plus search index, cache, or ML pipeline) that needs a principled alternative to distributed transactions for staying consistent, or when deciding whether a business constraint (inventory, account balance, username uniqueness) genuinely needs synchronous coordination versus can be checked asynchronously with a fix-up path.

## Data Integration
`book:9781098119065/ch13.html#sec_future_integration` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines why organizations end up combining multiple specialized storage and processing tools rather than relying on one general-purpose system, and how derived data, produced deterministically from a single ordered source via CDC or event logs, offers an alternative to distributed transactions for keeping these tools consistent. It also discusses the limits of total ordering at scale, capturing causal dependencies across services, and how batch and stream processing together support gradual schema evolution and reprocessing. Reach for it when you're deciding how to synchronize databases, search indexes, caches, or analytics systems and want to weigh event-log-based integration against distributed transactions.

## Unbundling Databases
`book:9781098119065/ch13.html#sec_future_unbundling` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how databases and Unix-style systems both manage information, but with opposing philosophies—one favoring integrated high-level abstractions, the other low-level composable tools. It explores federating disparate storage systems for unified reads versus unbundling them via event logs for synchronized writes, then extends into designing applications around dataflow, treating application code as derivation functions, and blurring boundaries between write paths and read paths, even pushing state changes to end-user devices. Reach for it when you're deciding whether to combine multiple specialized data stores through log-based synchronization rather than distributed transactions, or when designing systems around streaming dataflow instead of traditional request/response architectures.

## Aiming for Correctness
`book:9781098119065/ch13.html#sec_future_correctness` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how correctness can be reasoned about in stream-based architectures without relying solely on traditional ACID transactions. It walks through exactly-once semantics, the end-to-end argument for duplicate suppression and integrity checks, enforcing uniqueness and constraints via sharded logs, and the split between timeliness and integrity, including loosely enforced constraints and coordination-avoidance. It closes by discussing auditing, self-verification, and cryptographic tools like Merkle trees for catching corruption after the fact. Reach for it when you need to decide how to guarantee correctness and integrity in a distributed, event-driven system without paying the full cost of atomic commit or synchronous coordination.

## Summary
`book:9781098119065/ch13.html#id595` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary ties together the chapter's argument for treating data integration as flows of events between systems of record and derived views, rather than relying on a single monolithic tool. It recaps how loosely coupled, asynchronous transformations support robustness, evolvability, and offline-capable UIs, and revisits how idempotent operations and end-to-end request IDs can substitute for distributed transactions. It closes by linking audit techniques and blockchain-style verification to event-based architectures. Reach for it when you need a condensed recap of the book's streaming-systems philosophy and its reasoning about integrity without coordination.

## 14. Doing the Right Thing
`book:9781098119065/ch14.html#ch_ethics` · claude · 2026-07-12

This closing chapter leaves implementation behind to examine the ethics of predictive analytics and data collection: bias/discrimination amplification from historical data, accountability gaps in algorithmic decisions (credit scoring, hiring, criminal justice), self-reinforcing feedback loops, surveillance business models, GDPR-style consent and data-minimization limits, and data as a 'toxic asset.' Reach for it when you're weighing the societal consequences of a system you're designing (tracking, ML-driven decisions, behavioral data retention) rather than for architecture or implementation guidance; it closes with a chapter-by-chapter recap of the whole book.

## Predictive Analytics
`book:9781098119065/ch14.html#id389` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section examines how predictive analytics, used to score loan applicants, screen job candidates, or flag reoffense risk, can profoundly restrict people's opportunities. It discusses how algorithms trained on discriminatory historical data absorb and amplify bias even when protected traits are excluded, and how questions of accountability arise when automated verdicts go wrong. It also traces self-reinforcing feedback loops, from credit-score spirals to colluding pricing algorithms, showing how systemic effects compound harm. Reach for it when you need to weigh the ethical risks and unintended consequences of deploying data-driven decision systems that affect real people's lives.

## Privacy and Tracking
`book:9781098119065/ch14.html#id393` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This section argues that behavioral tracking, however useful for features, has expanded into pervasive surveillance serving advertisers rather than users, undermining meaningful consent and freedom of choice. It reframes privacy as the right to control disclosure, examines data as both economic asset and hazardous liability, and draws parallels to Industrial Revolution excesses to argue for cultural change, minimization, and self-regulation alongside legislation like GDPR. Reach for it when you want to think through the ethical stakes of collecting and retaining user data, or need arguments for why systems should minimize tracking and respect user consent.

## Summary
`book:9781098119065/ch14.html#id596` · claude-sonnet-5 prompt:b128a0d6b893 · 2026-09-28

This closing summary retraces the book's full arc, from foundational concerns about reliability, scalability, and data models through storage engines, encoding, replication, sharding, transactions, distributed systems pitfalls, consensus, and batch and stream processing, ending with the philosophy of unifying streaming architectures. It then recaps the final chapter's ethical reflections, noting how data systems can cause discrimination, surveillance, and harm alongside their benefits, and closes with a call for engineers to build technology responsibly. Reach for it when you want a concise recap of every chapter's themes or a refresher on the book's closing ethical message before deciding what to revisit.

## Glossary
`book:9781098119065/glossary01.html#ch_glossary` · claude · 2026-07-12

A back-of-book glossary of one-line definitions for the book's key terms (asynchronous, CAP theorem, consensus, quorum, sharding, serializability, two-phase commit, etc.) with pointers back to the relevant chapter sections; skip unless you need a quick refresher on terminology rather than an explanation of a technique.
