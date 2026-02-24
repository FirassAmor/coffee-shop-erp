# Deployment Architecture Documentation

This folder contains detailed documentation on multi-tenancy strategies, deployment topologies, and infrastructure decisions for the Coffee Shop ERP platform. These documents serve as reference material for architectural decisions.

## Documents

| Document | Description |
|----------|-------------|
| [01-MULTI-TENANCY-STRATEGIES.md](./01-MULTI-TENANCY-STRATEGIES.md) | Comparison of all three multi-tenancy approaches with trade-offs |
| [02-CURRENT-ARCHITECTURE.md](./02-CURRENT-ARCHITECTURE.md) | How the current shared-DB row-level isolation works and how to harden it |
| [03-SCHEMA-PER-TENANT.md](./03-SCHEMA-PER-TENANT.md) | Schema-per-tenant approach: implementation, migrations, connection routing |
| [04-DATABASE-PER-TENANT.md](./04-DATABASE-PER-TENANT.md) | Database-per-tenant approach: provisioning, routing, operational overhead |
| [05-DEPLOYMENT-TOPOLOGIES.md](./05-DEPLOYMENT-TOPOLOGIES.md) | Infrastructure layouts, scaling strategies, CI/CD pipelines |
| [06-DECISION-MATRIX.md](./06-DECISION-MATRIX.md) | When to migrate between approaches, decision criteria, migration paths |

## Current State

The project currently uses **Approach 1: Shared Database with Row-Level Isolation**. All restaurants share a single PostgreSQL database, and every tenant-scoped table includes a `restaurant_id` column for data isolation.

## Quick Reference

| Criteria | Shared DB (Current) | Schema-per-Tenant | DB-per-Tenant |
|----------|---------------------|--------------------|---------------|
| Isolation Level | Low | Medium | High |
| Infrastructure Cost | Low | Medium | High |
| Operational Complexity | Low | Medium | High |
| Migration Complexity | Low (run once) | Medium (per schema) | High (per DB) |
| Tenant Count Scalability | Thousands+ | Hundreds | Tens to low hundreds |
| Data Residency Support | No | Partial | Full |
| Per-Tenant Backup/Restore | No | Yes | Yes |
| Cross-Tenant Reporting | Easy | Medium | Hard |
