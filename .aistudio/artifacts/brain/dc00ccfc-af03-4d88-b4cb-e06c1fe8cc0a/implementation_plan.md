# Implementation Plan: SalePilot Frontend

## Objective
Create a minimalist, mobile-first, chat-focused frontend application for SalePilot using React, TypeScript, and Tailwind CSS.

## Architecture & Structure
- **Framework**: Vite + React + TypeScript.
- **Styling**: Tailwind CSS (Minimalist/Conversational theme).
- **Component Structure**:
  - `src/components/dashboard`: Widgets for Sales Volume, Conversion Rates, Top Products.
  - `src/components/leads`: Chat-interface for lead management.
  - `src/components/settings`: Bot configuration UI.
  - `src/components/catalog`: Unified product catalog view.
  - `src/api`: API client service for backend communication.

## Implementation Steps
1.  **Project Setup**: Initialize components and routing (React Router).
2.  **Dashboard Development**: Implement the chat-centric dashboard with requested metrics.
3.  **Module Development**: Build Leads, Bot Config, and Catalog views.
4.  **Backend Integration Hooks**: Create type-safe interfaces for consuming backend services (Odoo, Mercado Pago, Meta API).

## Backend Prompt for Future Implementation
"Create a scalable Node.js/TypeScript backend for 'SalePilot', a chat-commerce platform.
Requirements:
1. Integrate with Odoo ERP (API) for sales order and product sync.
2. Webhook handlers for Mercado Pago payment notifications.
3. API connectors for Meta (WhatsApp Business, Facebook Messenger, Instagram) for message handling.
4. Secure authentication and role-based access control.
5. RESTful API endpoints for the SalePilot frontend to consume.
6. Use clean, modular architecture (e.g., repository pattern, service layer)."
