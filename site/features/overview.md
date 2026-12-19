---
title: Weaviate Studio Features — Full-Featured Weaviate Management UI
description: Explore every feature in Weaviate Studio — Data Explorer, Generative Search (RAG), GraphQL Editor, RBAC, Backup & Restore, Schema Management, Multi-Vector Search, and Cluster Monitoring for self-hosted Weaviate.
---

# Features Overview

Weaviate Studio provides a comprehensive suite of tools for managing your Weaviate vector databases — all within VS Code.

## Core Features

| Feature                                                 | Description                                                                                                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Data Explorer**](/features/data-explorer)            | Interactive table browser with filtering, four vector search modes, MMR diversity, Boost, optional vector columns, cross-references, query profiling, and import |
| [**Generative Search**](/features/generative-search)    | RAG-powered natural language queries across collections                                                                                                          |
| [**GraphQL Editor**](/features/graphql-templates)       | Monaco editor with schema-aware templates and autocomplete                                                                                                       |
| [**RBAC & Security**](/features/rbac-security)          | Manage users, roles, and groups with API key rotation                                                                                                            |
| [**Backup & Restore**](/features/backup-restore)        | Create, restore, and cancel backups, including incremental backups                                                                                               |
| [**Cluster Management**](/features/cluster-management)  | Health monitoring and real-time node statistics                                                                                                                  |
| [**Multi-Tenancy Management**](/features/multi-tenancy) | Auto-tenant flags, bulk tenant states, and empty-tenant cleanup                                                                                                  |
| [**Schema Management**](/features/schema)               | Visualize collections, properties, and relationships                                                                                                             |
| [**Multi-Vector Search**](/features/muvera)             | Named-vector / Muvera search with join strategies                                                                                                                |

## Connection Management

- Connect to **multiple Weaviate instances** simultaneously
- Secure credential storage with VS Code's built-in secret storage
- Connection health monitoring and automatic reconnection
- Support for Cloud and Custom endpoints
- Configurable per-operation timeouts
- **Read-Only mode** to protect production data

## Tree View Explorer

The sidebar tree gives you a complete overview of your Weaviate instances:

- **Connection level:** Cluster info, backups, modules, collections
- **Collection level:** Properties (with nested objects), cross-references, vectors with an index description, inverted index, object TTL, generative config, statistics, sharding, replication, multi-tenancy

## Data Visualization

- **Table view** with flattened, readable tables for nested JSON
- **JSON view** with syntax highlighting and collapsible sections
- **Schema explorer** with interactive browsing of your data model
- Real-time results with instant feedback

## Keyboard Shortcuts

| Shortcut | Action               |
| -------- | -------------------- |
| `Ctrl+F` | Focus filter search  |
| `Ctrl+K` | Open filter builder  |
| `Ctrl+E` | Export data          |
| `Ctrl+R` | Refresh data         |
| `Escape` | Close modals/drawers |

## Supported Weaviate Versions

The extension requires a Weaviate server that supports the **Collections API** (v1.24+). Query profiling requires **v1.36.9+**. Multi-vector search (Muvera) requires **v1.26+** for near queries and **v1.27+** for hybrid queries. Diversify and Boost require **v1.39+**. Incremental backups require **v1.37+**. Object TTL requires a delete schedule on the server. API-key expiration requires **v1.41+** and an Enterprise license. HFresh is **1.38+**, 4-bit RQ and PathSeer are **1.40+**, and the RQ rescore factor is **1.41+**.
