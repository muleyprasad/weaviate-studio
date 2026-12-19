---
title: Weaviate Schema Management — Browse & Visualize Collections in VS Code
description: Explore Weaviate collection schemas, inspect nested properties, view raw JSON schema, and generate API code — Schema Explorer in the Weaviate Studio VS Code extension.
---

# Schema Management

Browse, visualize, and manage your Weaviate collection schemas with rich detail views and creation tools.

## Schema Explorer

### Overview Tab

Displays high-level collection information:

- Collection name and description
- Object count
- Vectorizer configuration
- Generative module configuration
- Sharding and replication settings

### Properties Tab

Lists all properties with detailed type information:

- Property names and data types
- Nested object structures (recursive navigation)
- Cross-reference targets. The sidebar also lists these under **Cross-references**, such as `writtenBy → Author`
- Indexing configuration (searchable, filterable)

### Raw JSON Tab

Complete schema definition in JSON format — useful for programmatic access or documentation.

### API Equivalent Tab

Code examples for recreating the schema in:

- Python (Weaviate client)
- JavaScript/TypeScript
- cURL

### Creation Scripts

Ready-to-use Python scripts for recreating collections programmatically.

## Visual Type Icons

| Icon | Type            |
| ---- | --------------- |
| 🔤   | Text            |
| 🔢   | Number          |
| ⬜   | Boolean         |
| 📅   | Date            |
| 📦   | Object (nested) |
| 📍   | Geo Coordinates |
| 📞   | Phone           |
| 📁   | Blob            |

## Creating Collections

Three paths to create a new collection:

### From Scratch

Configure everything manually — name, properties, vectorizer, generative module.

### Copy from Existing

Clone an existing collection's schema as a starting point. Schema is pre-filled, ready for modification.

### Import from JSON

Load a schema definition from a JSON file — useful for version-controlled schemas or migration between instances.

## Vector index

Add Collection has a **Vector index** section under the schema form. Leave every control on Default to keep the schema the form would have sent.

| Choice              | Options                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| **Index type**      | Default, HNSW, HFresh (1.38+), Flat                                    |
| **Filter strategy** | Default, Acorn, Sweeping, PathSeer (1.40+). Hidden for HFresh and Flat |
| **RQ bits**         | None, 1-bit, 4-bit (1.40+), 8-bit                                      |
| **Rescore factor**  | Optional. Weaviate 1.41+                                               |

The choice is stored on the new collection. The tree then labels that vector with a short description, such as `hnsw · rq-4 · sweeping`.

## Object TTL

Each collection has an **Object TTL** item in the tree. When TTL is off, the label reads **Object TTL (Disabled)**.

Right-click it and choose **Edit Object TTL**:

- Turn TTL on or off. Turning it off keeps the objects that are already stored.
- Delete based on creation time, last update time, or a date property.
- Set the TTL in seconds. Creation time and last update need the collection's timestamps to be indexed. A date property can use a negative offset.
- Hide expired objects from queries before the cleanup job deletes them.

The server rejects the save unless `OBJECTS_TTL_DELETE_SCHEDULE` is set.

## Drop a vector index

Right-click a vector and choose **Drop Vector Index**. Studio asks you to confirm. **Cancel** leaves the index in place. Confirming removes that vector's embeddings and leaves the objects. Cleanup runs in the background.

A read-only connection blocks the action before the dialog opens.

## Nested Properties

Collections with nested objects are displayed hierarchically:

- Expand nested properties to see sub-properties
- Visual indentation shows nesting depth
- Cross-references are clearly marked

## Export Schema

Right-click any collection → **"Export Collection Schema"** to save the complete schema definition as JSON. Useful for:

- Version controlling schemas
- Sharing schemas with teammates
- Creating backups before schema changes
