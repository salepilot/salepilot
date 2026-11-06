export interface paths {
    "/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Iniciar sesión con correo y contraseña */
        post: operations["authLogin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/otp/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Solicitar un código de acceso por correo
         * @description Responde 202 con el mismo cuerpo para correos existentes e inexistentes. El código tiene 6 dígitos, vence a los 10 minutos, permite 5 intentos, admite reenvío cada 30 segundos y un máximo de 5 envíos por correo por hora.
         */
        post: operations["authRequestOtp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/otp/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verificar código e iniciar sesión */
        post: operations["authVerifyOtp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/signup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Solicitar código para registro
         * @description Respuesta 202 neutral; no revela si el correo ya tiene una cuenta. Los códigos de acceso, registro y recuperación tienen 6 dígitos, vencen a los 10 minutos, permiten 5 intentos, admiten reenvío cada 30 segundos y un máximo de 5 envíos por correo por hora. La cuota se aplica igual a correos existentes e inexistentes.
         */
        post: operations["authSignup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/signup/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Verificar el código de registro
         * @description Código de 6 dígitos, con 10 minutos de vigencia y hasta 5 intentos; un error de código conserva el mismo mensaje para valores incorrectos o vencidos. Emite __Host-signup_session (Max-Age=900, Path=/, Secure, HttpOnly, SameSite=Lax, sin Domain), que se consume al completar el alta.
         */
        post: operations["authVerifySignupCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/signup/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Completar registro y crear el primer negocio
         * @description El negocio y el owner se crean solo después de verificar el correo o validar una identidad Google nueva. En ambos casos se requiere aceptación explícita de términos. La cookie de registro se consume únicamente al completar el alta correctamente; la API debe evitar crear registros duplicados si se repite una solicitud con la misma sesión de alta.
         */
        post: operations["authCompleteSignup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/google/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Iniciar autenticación con Google */
        get: operations["authGoogleStart"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/google/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Recibir el retorno de autenticación de Google */
        get: operations["authGoogleCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/forgot-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Solicitar recuperación de contraseña por correo
         * @description Respuesta 202 neutral para cuentas existentes e inexistentes. Envía en el mismo correo un enlace y un código alternativo de 6 dígitos; el mismo mensaje se devuelve en ambos casos. El código tiene 6 dígitos, vence a los 10 minutos, permite 5 intentos, admite reenvío cada 30 segundos y un máximo de 5 envíos por correo por hora. La cuota se aplica igual a correos existentes e inexistentes.
         */
        post: operations["authForgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/reset-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Establecer nueva contraseña con enlace o código */
        post: operations["authResetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Renovar el token de acceso mediante cookie HttpOnly */
        post: operations["authRefresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cerrar sesión (invalida cookie y token) */
        post: operations["authLogout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener perfil del usuario autenticado */
        get: operations["authMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/switch-tenant": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cambiar de negocio activo */
        post: operations["authSwitchTenant"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Establecer o cambiar contraseña
         * @description Para una cuenta autenticada sin contraseña, reauthCode es el código de 6 dígitos solicitado por /auth/forgot-password para el correo de la sesión.
         */
        put: operations["authSetPassword"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/google/link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Iniciar vinculación de Google */
        post: operations["authGoogleLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/identities/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Desvincular método de acceso */
        delete: operations["authDeleteIdentity"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar conversaciones con filtros y paginación por cursor */
        get: operations["listConversations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener detalle de una conversación */
        get: operations["getConversation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations/{id}/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener historial de mensajes de una conversación */
        get: operations["listMessages"];
        put?: never;
        /** Enviar un mensaje manual a la conversación */
        post: operations["createMessage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations/{id}/take": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Tomar la conversación por parte del asesor actual */
        post: operations["takeConversation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations/{id}/assignment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Asignar o desasignar una conversación
         * @description Al asignar pasa a agent_active; al desasignar pasa a waiting_agent.
         */
        patch: operations["updateConversationAssignment"];
        trace?: never;
    };
    "/conversations/{id}/release": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Liberar conversación para que vuelva al bot o a la cola */
        post: operations["releaseConversation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/conversations/{id}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cerrar la conversación */
        post: operations["closeConversation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Cambiar el estado de un pedido (PROPUESTA 0.2.0, pendiente de aprobación)
         * @description Transiciones permitidas: pending_confirmation -> confirmed | cancelled; confirmed -> preparing | cancelled; preparing -> shipped | cancelled; shipped -> delivered. Cancelar solo owner y admin. Cualquier otra transición responde 409 invalid_transition. Si el estado actual no es fromStatus, 409 order_conflict.
         */
        patch: operations["updateOrderStatus"];
        trace?: never;
    };
    "/contacts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar contactos */
        get: operations["listContacts"];
        put?: never;
        /** Crear un contacto (PROPUESTA 0.2.0, pendiente de aprobación) */
        post: operations["createContact"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contacts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener información detallada del contacto */
        get: operations["getContact"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Editar etiquetas y notas de un contacto (PROPUESTA 0.2.0, pendiente de aprobación) */
        patch: operations["updateContact"];
        trace?: never;
    };
    "/contacts/{id}/erasure": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Suprimir los datos personales de un contacto (Ley 1581 de 2012) (PROPUESTA 0.2.0)
         * @description Anonimiza el contacto: borra nombre, teléfono, correo, notas y etiquetas. Los pedidos y mensajes conservan solo lo exigido por ley. No se puede deshacer. Solo owner y admin.
         */
        post: operations["eraseContactData"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar pedidos en el panel de administración */
        get: operations["listOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalle de pedido en el panel */
        get: operations["getOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bot-config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener configuración global del bot de ventas */
        get: operations["getBotConfig"];
        /**
         * Actualizar configuración del bot
         * @description Guarda la configuración del bot. Envía `If-Match` con la versión que la persona vio (`v3` o `"v3"`). Si otra persona guardó antes, el servidor responde 409 `version_conflict` y no aplica el cambio.
         */
        put: operations["updateBotConfig"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bot/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Estado del bot (activo o pausado) */
        get: operations["getBotStatus"];
        /**
         * Pausar o reanudar el bot
         * @description Con el bot pausado, los mensajes nuevos no se responden con IA: el servidor los deriva al equipo como traspaso y deja en la conversación el aviso `bot_paused`. El servidor decide el efecto; el front solo lo refleja.
         */
        put: operations["updateBotStatus"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bot/metrics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Métricas de desempeño del bot en un periodo */
        get: operations["getBotMetrics"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bot-config/simulate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Probar el bot con una configuración sin guardar y respuestas de IA con datos reales de la tienda
         * @description El servidor arma la respuesta con el borrador recibido y el catálogo real; no guarda la configuración, no escribe a clientes y descuenta del límite `ai_tokens`. Requiere la función `bot.simulator.ai` del plan.
         */
        post: operations["simulateBotReply"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/callbacks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Agendar una devolución de llamada para una conversación diferida
         * @description Crea la solicitud para que el equipo contacte al cliente cuando vuelva a estar disponible. Solo aplica a conversaciones con `handoffDeferred: true`; la conversación sigue con el bot.
         */
        post: operations["requestCallback"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener la configuración de la tienda pública y su estado de publicación */
        get: operations["getStoreSettings"];
        /**
         * Actualizar datos legales, políticas y enlaces de la tienda
         * @description Guarda datos legales, políticas, enlaces y asistente. `rutFileName` y `rutFileUrl` pueden ir vacíos: ya no
         *     provocan 422 (aprobado 2026-11-05). El borrador de la apariencia se guarda aparte con
         *     `PATCH /store-settings/appearance`, para que un dato legal inválido no bloquee el diseño. `appearance` en este
         *     cuerpo sigue admitido por compatibilidad, pero el panel ya no lo envía.
         */
        put: operations["updateStoreSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/rut": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Subir la copia del RUT (PDF, JPG o PNG, máximo 512 KB)
         * @description Se llama al guardar la configuración, no al elegir el archivo. Devuelve nombre y URL, que el cliente
         *     envía en PUT /store-settings. El RUT es opcional (aprobado 2026-11-05: el panel recuerda subirlo, pero no
         *     bloquea guardar ni publicar) y solo lo ve el panel: nunca se expone en la API pública de la tienda. Archivo inválido: 422 con code invalid_file.
         */
        post: operations["uploadStoreRut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publicar la tienda (solo si cumple todos los requisitos) */
        post: operations["publishStore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/unpublish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Despublicar la tienda (vuelve a borrador) */
        post: operations["unpublishStore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/appearance/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las imágenes ya subidas a la tienda
         * @description Alimenta la biblioteca de medios del editor de apariencia. Devuelve las imágenes del negocio con su
         *     URL, dimensiones y nombre original, de la más reciente a la más antigua.
         */
        get: operations["listStoreAppearanceImages"];
        put?: never;
        /**
         * Subir una imagen de la apariencia de la tienda (logo, portada o historia)
         * @description Se llama al guardar la apariencia, no al elegir el archivo. Acepta JPG, PNG o WebP (nunca SVG), máximo
         *     2 MB. Devuelve la URL y las dimensiones; el cliente las envía en PUT /store-settings con su texto
         *     alternativo. Archivo inválido: 422 con code invalid_file.
         */
        post: operations["uploadStoreAppearanceImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/appearance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Guardar solo el borrador de la apariencia (PATCH parcial)
         * @description Aprobado 2026-11-05.
         *     Actualiza únicamente `appearance`. No valida ni modifica datos legales, políticas ni el RUT, así que un
         *     requisito pendiente de «Mi tienda» no bloquea el diseño. Control de concurrencia con `version` (409
         *     `version_conflict`). 422 con `details.fields` con las rutas que fallan (formato, contraste, secciones).
         */
        patch: operations["updateStoreAppearance"];
        trace?: never;
    };
    "/store-settings/appearance/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publicar la apariencia guardada (la tienda pública pasa a usarla)
         * @description Promueve el borrador `appearance` a `publishedAppearance`. Hasta entonces la tienda pública conserva la
         *     apariencia publicada. El servidor vuelve a validar el contraste (422 con code appearance_contrast).
         */
        post: operations["publishStoreAppearance"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/appearance/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las versiones publicadas de la apariencia (más reciente primero)
         * @description Aprobado 2026-11-05 (Fase 1 del editor). Cada publicación de la apariencia crea una versión inmutable en el
         *     servidor. Se conservan las últimas 10 (propuesta ajustable); la más antigua se descarta al superar el tope.
         *     El autosave del borrador no crea versiones.
         */
        get: operations["listStoreAppearanceVersions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/appearance/versions/{versionId}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Restaurar una versión publicada como borrador (no publica)
         * @description Reemplaza el borrador `appearance` por el contenido de la versión indicada. No toca `publishedAppearance`:
         *     la tienda pública no cambia hasta que se publique de nuevo. Control de concurrencia con `version` (409
         *     `version_conflict`). 404 si la versión ya no existe (descartada por el tope de retención).
         */
        post: operations["restoreStoreAppearanceVersion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/policies/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las versiones publicadas de las políticas (más reciente primero)
         * @description Cada cambio en el contenido de las políticas crea una versión inmutable. La versión vigente es la que
         *     acepta el checkout; las órdenes guardan la versión que el comprador aceptó.
         */
        get: operations["listStorePolicyVersions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/policies/versions/{versionId}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Restaurar una versión publicada de las políticas
         * @description Publica de nuevo el contenido de la versión indicada como una versión nueva. El historial no se reescribe:
         *     la restauración queda registrada como la versión vigente. Control de concurrencia con `version` (409).
         */
        post: operations["restoreStorePolicyVersion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener el estado de los pagos de la tienda (pasarelas y métodos manuales) */
        get: operations["getStorePayments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments/wompi": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Conectar o reemplazar las credenciales de Wompi de la tienda
         * @description El servidor valida las llaves contra Wompi antes de guardarlas y las cifra por campo. Nunca las devuelve:
         *     la respuesta trae solo `keyHint`. Llaves rechazadas por Wompi: 422 con code invalid_credentials y
         *     details.fields con los campos. El modo (`test` o `live`) lo deduce el servidor del prefijo de la llave pública.
         */
        put: operations["saveWompiCredentials"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments/mercadopago/connect-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Iniciar la autorización (OAuth) de la cuenta de Mercado Pago de la tienda
         * @description El servidor crea la sesión y el parámetro state, y devuelve la URL de autorización. El front solo redirige.
         *     Al terminar, el servidor vuelve a /store-settings?tab=payments&connected=mercadopago o con &error={code}.
         */
        post: operations["createMercadoPagoConnectSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Desconectar una pasarela y borrar sus credenciales
         * @description Borra las credenciales cifradas. Si era el único método de pago de una tienda publicada, el servidor la
         *     devuelve a borrador (code store_not_ready al volver a publicar).
         */
        delete: operations["disconnectPaymentProvider"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments/{provider}/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Volver a verificar las credenciales guardadas contra la pasarela */
        post: operations["verifyPaymentProvider"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/appearance/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pedir sugerencias de estilo a la IA (solo valores curados; nunca se aplican solas)
         * @description Aprobado 2026-11-05. Recibe una descripción corta del estilo que busca el negocio y devuelve hasta 3
         *     propuestas hechas SOLO con valores curados (plantilla, color principal y acento con contraste AA, par
         *     tipográfico, radio, densidad, estilo de portada y secciones activas). Nunca propone ni reescribe textos,
         *     imágenes, políticas, preguntas ni opiniones: eso lo aporta la gente. No guarda nada: el front muestra la
         *     diferencia, la persona la aplica al borrador y decide si guarda y publica. 402 `feature_not_in_plan` si el
         *     plan no incluye la IA; 422 `validation_error` si la descripción es inválida.
         */
        post: operations["suggestStoreAppearance"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/extensions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar las extensiones instaladas en la tienda y si están activas
         * @description Aprobado 2026-11-05. Las extensiones son apps de terceros que SalePilot registra y revisa; el negocio solo las
         *     activa o desactiva. Cada una ocupa un espacio con nombre (`slot`) y se muestra aislada: ver `/store/extensions`.
         */
        get: operations["listStoreExtensions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/extensions/{extensionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Activar o desactivar una extensión instalada
         * @description Solo el rol owner. El servidor es quien decide qué extensiones existen; el front solo las enciende o apaga.
         */
        put: operations["updateStoreExtension"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/purchase-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Obtener las reglas de compra de la tienda (envío gratis y compra mínima)
         * @description Aprobado 2026-11-05. Las define el propietario de la tienda; ninguna tiene valor por defecto (null = sin regla).
         *     El servidor es la fuente de verdad: calcula el costo de envío y valida el pedido mínimo al crear y al completar
         *     el checkout. El front solo las refleja en el carrito.
         */
        get: operations["getStorePurchaseRules"];
        /**
         * Guardar las reglas de compra de la tienda
         * @description Solo el rol owner. Montos en pesos enteros, de 0 a 100.000.000 (propuesta ajustable). Si hay envío gratis y
         *     compra mínima a la vez, el envío gratis debe ser igual o mayor que la mínima (si no, nunca se aplicaría): 422
         *     validation_error con details.fields.
         */
        put: operations["updateStorePurchaseRules"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store-settings/payments/manual": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Guardar los métodos de pago manuales (transferencia y contra entrega)
         * @description Son datos del negocio, no secretos. Activar la transferencia exige banco, número de cuenta y titular
         *     (422 validation_error). Los textos los aporta la gente.
         */
        put: operations["updateManualPayments"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener la configuración de la agenda (horarios, cierres y reglas de reserva) */
        get: operations["getBookingSettings"];
        /**
         * Guardar la configuración de la agenda
         * @description Los intervalos de un día no pueden solaparse y cada uno debe terminar después de empezar. Con reservas futuras
         *     ya aceptadas, un cambio de horario no las cancela: el servidor responde 409 `bookings_outside_new_hours` con la
         *     lista en `details.bookingIds` para que la persona las reprograme o las cancele de forma explícita.
         */
        put: operations["updateBookingSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar los servicios del catálogo con su configuración de reserva */
        get: operations["listBookableServices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/services/{productId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Activar o configurar la reserva de un producto del catálogo
         * @description Activar la reserva exige que el producto esté activo en el catálogo. Con `paymentMode: online` la tienda debe
         *     tener un método de pago configurado (422 `payment_not_configured`). Desactivar la reserva no cancela las
         *     reservas ya aceptadas.
         */
        put: operations["updateBookableService"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar reservas (agenda) en el panel de administración
         * @description `from` y `to` son fechas de calendario en America/Bogota e incluyen ambos extremos. La vista de calendario del
         *     panel es esta misma lista acotada a un rango; no hay otro endpoint.
         */
        get: operations["listBookings"];
        put?: never;
        /**
         * Crear una reserva desde el panel (por ejemplo, tras una llamada)
         * @description El servidor valida el horario con las mismas reglas que la tienda, salvo la antelación mínima, que un asesor
         *     puede saltarse. Una reserva creada por el panel nace `confirmed`. Horario ocupado: 409 `slot_unavailable`.
         */
        post: operations["createBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Consultar los horarios disponibles de un servicio desde el panel
         * @description Mismo cálculo que la disponibilidad pública (`getServiceAvailability`), pensado para crear o reprogramar una
         *     reserva desde el panel: no aplica la antelación mínima (un asesor puede reservar con poco margen) y al
         *     reprogramar se excluye la propia reserva con `excludeBookingId`, para que su horario actual aparezca libre.
         *     `from` y `to` son fechas en America/Bogota, ambas incluidas, con un máximo de 31 días (422
         *     `range_too_large`). Solo es una consulta: no reserva ni retiene el horario.
         */
        get: operations["getBookingAvailability"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/professionals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar los profesionales con agenda propia */
        get: operations["listBookingProfessionals"];
        put?: never;
        /**
         * Crear un profesional con agenda propia
         * @description Un profesional atiende una sola cita a la vez. Su horario nunca puede salirse del horario del negocio: el
         *     servidor intersecta el horario propio (o el del negocio si es `null`) con los cierres del negocio y con las
         *     ausencias del profesional. Qué servicios hace cada uno se define en `BookableService.professionalIds`.
         */
        post: operations["createBookingProfessional"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/professionals/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Editar un profesional o desactivarlo
         * @description Desactivar (`isActive: false`) no cancela sus reservas ya aceptadas: siguen asignadas hasta que se
         *     reprogramen, pero no se le ofrecen horarios nuevos. Quitar horas o añadir ausencias que dejen reservas fuera
         *     del horario responde 409 `bookings_outside_new_hours` con `details.bookingIds`.
         */
        put: operations["updateBookingProfessional"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/series/{seriesId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancelar una reserva recurrente desde una ocurrencia en adelante
         * @description Cancela la ocurrencia `fromBookingId` y todas las siguientes que sigan abiertas; las anteriores no se tocan.
         *     Cada ocurrencia cancelada libera su cupo. Para cancelar solo una, se usa `PUT /bookings/{id}/status`.
         */
        post: operations["cancelBookingSeries"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/waitlist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar la lista de espera de horarios llenos */
        get: operations["listWaitlistEntries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/waitlist/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Sacar a una persona de la lista de espera
         * @description Solo se puede pasar a `cancelled`. Ofrecer un cupo, aceptarlo y vencerlo lo hace el servidor. Si la entrada
         *     estaba `offered`, el cupo ofrecido pasa a la siguiente persona en la lista.
         */
        put: operations["updateWaitlistEntryStatus"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener el detalle de una reserva */
        get: operations["getBooking"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Cambiar el estado de una reserva (confirmar, cancelar, completar o marcar inasistencia)
         * @description Transiciones válidas: `pending_confirmation`→`confirmed`|`cancelled`; `pending_payment`→`cancelled` (la
         *     confirmación por pago la hace solo el servidor); `confirmed`→`completed`|`no_show`|`cancelled`.
         *     `completed` y `no_show` solo después de la hora de inicio. Cualquier otra: 409 `invalid_transition`. Al
         *     cancelar o marcar inasistencia el cupo se libera y `reason` se guarda.
         */
        put: operations["updateBookingStatus"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/bookings/{id}/reschedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reprogramar una reserva a otro horario
         * @description Conserva el número de reserva y el cliente; libera el cupo anterior y toma el nuevo en una sola operación.
         *     Solo reservas `pending_confirmation`, `pending_payment` o `confirmed`. Horario ocupado: 409 `slot_unavailable`.
         */
        post: operations["rescheduleBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/channels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar canales de comunicación */
        get: operations["listChannels"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/channels/connect-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Iniciar la conexión (o reconexión) de un canal con el proveedor
         * @description El servidor crea la sesión y el parámetro state, y devuelve la URL de autorización del proveedor. El front solo redirige a esa URL: no recibe ni guarda tokens ni secretos. Al terminar, el servidor vuelve a /channels?connected={channelId} o /channels?error={code}, donde code es un valor de ChannelConnectErrorCode. Con reconnectChannelId se renueva la autorización de un canal que requiere atención, sin crear otro ni consumir cupo del plan.
         */
        post: operations["createChannelConnectSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/channels/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Eliminar un canal
         * @description Quita el canal y revoca su autorización con el proveedor. Las conversaciones existentes se conservan.
         */
        delete: operations["deleteChannel"];
        options?: never;
        head?: never;
        /** Actualizar estado o ajustes de un canal */
        patch: operations["updateChannel"];
        trace?: never;
    };
    "/integrations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar integraciones externas */
        get: operations["listIntegrations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integrations/connect-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Iniciar la conexión de una integración con el proveedor
         * @description Para Shopify y WooCommerce, igual que en canales: el servidor crea la sesión y el state y devuelve la URL de autorización (`custom_webhook` no usa OAuth: 422, se crea en POST /integrations/custom-webhook); el front solo redirige y nunca recibe credenciales. Al terminar, el servidor vuelve a /channels?tab=integrations&connected={integrationId} o &error={code}. Consume el cupo connectors del plan.
         */
        post: operations["createIntegrationConnectSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integrations/custom-webhook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Crear una integración de webhook propio (dirección y secreto de firma del negocio)
         * @description A diferencia de Shopify y WooCommerce, no hay OAuth: el negocio aporta la dirección de su servidor y un
         *     secreto con el que SalePilot firma cada envío (HMAC-SHA256 en el encabezado `X-SalePilot-Signature`). El secreto es
         *     **de solo escritura**: el servidor lo cifra y nunca lo devuelve. La dirección debe ser `https` y pública;
         *     el servidor rechaza direcciones locales, privadas o que resuelvan a ellas (422 `invalid_webhook_url`,
         *     protección contra SSRF) y revalida la resolución en cada envío. Consume el cupo `connectors` y exige la
         *     función `connectors.custom_webhook` del plan (402 `plan_limit_reached` o `feature_not_in_plan`).
         */
        post: operations["createCustomWebhookIntegration"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integrations/{id}/custom-webhook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Cambiar la dirección o rotar el secreto de un webhook propio
         * @description Reemplaza la dirección y el secreto de firma. El secreto anterior deja de usarse de inmediato.
         *     Solo aplica a integraciones con `provider: custom_webhook` (otro proveedor: 404). Mismas validaciones de
         *     dirección que al crear (422 `invalid_webhook_url`).
         */
        put: operations["updateCustomWebhookIntegration"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integrations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Actualizar estado de integración */
        patch: operations["updateIntegration"];
        trace?: never;
    };
    "/team/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar miembros del equipo */
        get: operations["listTeamMembers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/team/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar invitaciones del equipo (PROPUESTA 0.2.0, pendiente de aprobación) */
        get: operations["listTeamInvitations"];
        put?: never;
        /** Invitar a un nuevo colaborador */
        post: operations["createTeamInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/team/invitations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revocar una invitación pendiente (PROPUESTA 0.2.0) */
        delete: operations["revokeTeamInvitation"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/team/invitations/{id}/resend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reenviar una invitación pendiente y renovar su vigencia (PROPUESTA 0.2.0) */
        post: operations["resendTeamInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/team/members/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Eliminar o desactivar integrante del equipo */
        delete: operations["deleteTeamMember"];
        options?: never;
        head?: never;
        /** Actualizar rol, estado o disponibilidad de un integrante */
        patch: operations["updateTeamMember"];
        trace?: never;
    };
    "/metrics/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Resumen de KPIs y serie diaria para el Dashboard */
        get: operations["getMetricsSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catálogo de planes disponibles (free, pro, business) */
        get: operations["listBillingPlans"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/subscription": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Estado de suscripción actual y periodo de prueba */
        get: operations["getSubscriptionState"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/entitlements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Entitlements (fuente de verdad para límites y funciones habilitadas) */
        get: operations["getEntitlements"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Consumo por día y por métrica */
        get: operations["getBillingUsage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/checkout-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Crear sesión de pago alojado para contratar o cambiar plan */
        post: operations["createBillingCheckoutSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/portal-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Crear sesión para el portal de facturación */
        post: operations["createBillingPortalSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/subscription/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Solicitar cancelación de la suscripción al final del periodo */
        post: operations["cancelSubscription"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/subscription/reactivate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reactivar una suscripción pendiente de cancelación */
        post: operations["reactivateSubscription"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/subscription/change-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cambiar entre planes de pago sin pasar por un nuevo checkout
         * @description Para quien ya tiene un plan de pago. La subida rige de inmediato y el servidor cobra la diferencia
         *     del periodo; la bajada rige al final del periodo (`pendingPlan` y `pendingChangeAt` en la suscripción).
         *     El servidor valida el cambio y los cupos del plan de destino.
         */
        post: operations["changeSubscriptionPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing/invoices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Historial de cobros de la suscripción
         * @description Valores finales en COP; sin desglose de impuestos porque el vendedor no es responsable de IVA.
         */
        get: operations["listBillingInvoices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Historial de exportaciones (solo metadatos, nunca el contenido) */
        get: operations["listExportJobs"];
        put?: never;
        /**
         * Crear un trabajo de exportación de datos del negocio en CSV
         * @description Responde 402 `trial_expired` si la prueba terminó: no hay exportación tras vencer la prueba.
         *     Exportar contactos exige la función de datos personales completos; sin ella el CSV sale enmascarado.
         *     El archivo se borra a las 24 horas o tras la primera descarga correcta.
         */
        post: operations["createExportJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/exports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Estado de un trabajo de exportación */
        get: operations["getExportJob"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/imports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Historial de importaciones (solo metadatos) */
        get: operations["listImportJobs"];
        put?: never;
        /**
         * Subir un CSV y validarlo en seco (no cambia datos)
         * @description El servidor valida todo el archivo y no guarda nada hasta la confirmación. El front no interpreta el CSV.
         *     Responde 402 `plan_limit_reached` si el archivo supera `import_rows_per_job` del plan.
         *     Archivo: CSV UTF-8 con encabezados en la primera fila; los encabezados se leen sin distinguir mayúsculas.
         *     Las filas con error se reportan por número de fila (la fila 1 es el encabezado); una columna obligatoria
         *     ausente se reporta en la fila 1. Si hay errores el trabajo queda `invalid` y no se puede confirmar.
         *
         *     **contacts** (obligatorias: `full_name`, `phone`; opcionales: `email`, `channel`, `tags`, `notes`)
         *     - `full_name`: 2 a 120 caracteres.
         *     - `phone`: formato internacional con `+` y código de país, por ejemplo `+573001234567` (8 a 15 dígitos).
         *     - `email`: correo válido.
         *     - `channel`: `whatsapp`, `instagram`, `messenger` o `webchat`; por defecto `whatsapp`.
         *     - `tags`: separadas por `|`; máximo 10 de hasta 30 caracteres.
         *     - `notes`: hasta 500 caracteres.
         *     - Un teléfono que ya existe, o repetido dentro del archivo, **no es error**: la fila se omite y se informa en `warnings`.
         *     - Exige `authorizationConfirmed=true`; sin ello responde 422 `authorization_required`. El servidor registra quién la confirmó y cuándo (auditoría).
         *
         *     **orders** (históricos; una fila por producto, agrupadas por `order_number`).
         *     Obligatorias: `order_number`, `contact_phone`, `order_status`, `payment_status`, `payment_method`, `created_at`,
         *     `shipping_address_line`, `shipping_city`, `shipping_department`, `item_name`, `item_quantity`, `item_unit_price_cop`.
         *     Opcionales: `paid_at` (obligatoria si `payment_status` es `paid`), `shipping_notes`, `shipping_cost_cop`, `tax_amount_cop`, `tracking_number`, `carrier`.
         *     - Importar pedidos **no** descuenta inventario, no cobra, no envía mensajes y no activa al bot.
         *     - `order_number`: letras, números y guiones, 3 a 30 caracteres. Uno que ya existe se omite con un aviso.
         *     - `contact_phone`: debe pertenecer a un contacto existente; si no, error "el contacto no existe" (se importa primero).
         *     - `order_status`, `payment_status`, `payment_method`: valores del esquema `Order`.
         *     - `created_at`, `paid_at`: fecha pasada (`AAAA-MM-DD` o ISO 8601).
         *     - `item_quantity`: entero mayor que 0. `item_unit_price_cop`, `shipping_cost_cop`, `tax_amount_cop`: enteros en pesos, sin decimales.
         *     - Los precios unitarios ya incluyen el impuesto indicado en `tax_amount_cop` (que no puede superar el valor de los productos).
         *       El servidor calcula `subtotalCop` = productos − impuesto y `totalCop` = productos + envío.
         *     - Todas las columnas que describen el pedido (todas menos `item_*`) deben ser iguales en las filas del mismo pedido.
         *     - Al confirmar, el servidor recalcula los totales (`totalOrdersCount`, `totalSpentCop`) de los contactos afectados; el archivo no trae totales.
         */
        post: operations["createImportJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/imports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Estado y resultado de la validación o aplicación de una importación */
        get: operations["getImportJob"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/imports/{id}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Aplicar una importación ya validada */
        post: operations["confirmImportJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/onboarding/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Guardar el perfil inicial del negocio */
        put: operations["updateOnboardingProfile"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/onboarding/progress": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener checklist de activación inicial */
        get: operations["getOnboardingProgress"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/onboarding/steps/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Actualizar estado de un paso de activación */
        patch: operations["updateOnboardingStep"];
        trace?: never;
    };
    "/store/config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Configuración de tienda, datos legales del vendedor y políticas */
        get: operations["getStoreConfig"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Árbol de categorías públicas de la tienda */
        get: operations["listStoreCategories"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar productos administrables del catálogo */
        get: operations["listCatalogProducts"];
        put?: never;
        /** Crear producto */
        post: operations["createCatalogProduct"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog/products/taxonomy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener categorías y colecciones disponibles */
        get: operations["getCatalogTaxonomy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog/products/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener producto del catálogo */
        get: operations["getCatalogProduct"];
        put?: never;
        post?: never;
        /** Eliminar producto */
        delete: operations["deleteCatalogProduct"];
        options?: never;
        head?: never;
        /** Actualizar producto */
        patch: operations["updateCatalogProduct"];
        trace?: never;
    };
    "/catalog/products/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Aplicar una acción a varios productos */
        post: operations["bulkUpdateCatalogProducts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/catalog/products/{id}/inventory-adjustments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ajustar inventario de una variante */
        post: operations["adjustCatalogInventory"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Buscar y filtrar catálogo de productos con facets */
        get: operations["listStoreProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/products/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ficha detallada del producto por slug */
        get: operations["getStoreProductBySlug"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/products/by-id/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ficha detallada del producto por id */
        get: operations["getStoreProductById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/search/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Sugerencias rápidas de búsqueda para autocompletado */
        get: operations["getStoreSearchSuggestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/carts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Crear un carrito de compras anónimo */
        post: operations["createCart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/carts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener estado actual del carrito */
        get: operations["getCart"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/carts/{id}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Agregar item al carrito */
        post: operations["addCartItem"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/carts/{id}/items/{itemId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Eliminar item del carrito */
        delete: operations["removeCartItem"];
        options?: never;
        head?: never;
        /** Modificar cantidad de un item del carrito */
        patch: operations["updateCartItem"];
        trace?: never;
    };
    "/store/extensions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Extensiones activas de la tienda, por espacio
         * @description Aprobado 2026-11-05. Devuelve solo las extensiones que el propietario activó. La tienda las muestra dentro de un
         *     iframe aislado (`sandbox="allow-scripts"`, sin `allow-same-origin`, sin navegación ni formularios ni
         *     ventanas), de altura fija, sin acceso al DOM, a las cookies ni al almacenamiento de la tienda. `src` es siempre
         *     https y de un dominio que SalePilot revisó y agregó a `frame-src` de la CSP.
         */
        get: operations["listPublicStoreExtensions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/checkouts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Iniciar borrador de checkout desde un carrito */
        post: operations["createCheckoutDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/checkouts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Actualizar borrador de checkout (contacto, dirección, método de entrega, pago) */
        patch: operations["updateCheckoutDraft"];
        trace?: never;
    };
    "/store/checkouts/{id}/delivery-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Obtener opciones de envío con costo y plazo */
        get: operations["getCheckoutDeliveryOptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/checkouts/{id}/payment-methods": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar métodos de pago disponibles para la tienda */
        get: operations["getCheckoutPaymentMethods"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/checkouts/{id}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Completar checkout de forma idempotente */
        post: operations["completeCheckout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/orders/{id}/access-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Intercambiar token de acceso a pedido por cookie de sesión corta httpOnly */
        post: operations["createOrderAccessSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/orders/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Consulta pública del estado del pedido */
        get: operations["getStoreOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/services/{slug}/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Consultar los horarios disponibles de un servicio
         * @description La disponibilidad la calcula solo el servidor (horarios, cierres, duración, margen entre citas, cupo y
         *     antelación); el front y el asistente nunca la deducen. `from` y `to` son fechas en America/Bogota, ambas
         *     incluidas, con un máximo de 31 días (422 `range_too_large`). Un producto sin reserva activa responde 422
         *     `service_not_bookable`. Solo es una consulta: no reserva ni retiene el horario.
         */
        get: operations["getServiceAvailability"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reservar un horario de un servicio
         * @description La reserva siempre nace de una acción explícita de la persona (botón «Reservar»); el asistente puede proponer
         *     un horario de la disponibilidad pero nunca crea ni confirma la reserva por su cuenta. El servidor revalida el
         *     horario: ocupado o fuera de la ventana, 409 `slot_unavailable`. El estado inicial lo decide el servidor:
         *     `pending_payment` (pago en línea, con `paymentUrl` y retención del cupo por `paymentHoldMinutes`),
         *     `pending_confirmation` (confirmación manual) o `confirmed`. Con la misma `Idempotency-Key` devuelve la reserva
         *     ya creada (200) en lugar de duplicarla. `acceptedPrivacy` debe ser `true` (habeas data).
         */
        post: operations["createStoreBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/bookings/{id}/access-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Intercambiar el token de acceso a una reserva por una cookie de sesión corta httpOnly */
        post: operations["createBookingAccessSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/bookings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Consulta pública del estado de una reserva */
        get: operations["getStoreBooking"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/bookings/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancelar una reserva propia dentro del plazo permitido
         * @description Solo mientras `StoreBooking.canCancel` sea `true`. Fuera de plazo, 409 `cancellation_window_closed` con
         *     `details.cancelDeadline`; en un estado que no admite cancelar, 409 `invalid_transition`. El servidor libera
         *     el cupo y decide si procede un reembolso (nunca el front).
         */
        post: operations["cancelStoreBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/services/{slug}/quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Cotizar una reserva (total con impuestos y depósito)
         * @description Devuelve lo que se va a cobrar antes de reservar, sin cargos ocultos: total con impuestos, depósito que se
         *     paga ahora (si el servicio es de depósito) y saldo que se paga en el lugar. Lo calcula el servidor; el front
         *     solo lo muestra. Un producto sin reserva activa responde 422 `service_not_bookable`.
         */
        get: operations["getServiceBookingQuote"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/bookings/{id}/reschedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reprogramar una reserva propia a otro horario
         * @description Solo mientras `StoreBooking.canReschedule` sea `true` (estado `pending_confirmation` o `confirmed`, antes de
         *     `rescheduleDeadline` y sin superar `maxReschedulesPerBooking`). Conserva el número de reserva, el servicio, el
         *     precio y lo ya pagado; libera el cupo anterior y toma el nuevo en una sola operación. Con confirmación manual
         *     la reserva vuelve a `pending_confirmation`; con automática sigue `confirmed`. Fuera de plazo, 409
         *     `reschedule_window_closed` (con `details.rescheduleDeadline`); sin reprogramaciones disponibles, 409
         *     `reschedule_limit_reached`; horario ocupado, 409 `slot_unavailable`. En una serie solo se mueve esa ocurrencia.
         */
        post: operations["rescheduleStoreBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/services/{slug}/waitlist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Entrar a la lista de espera de un horario lleno
         * @description Solo para horarios que la disponibilidad marca con `canJoinWaitlist: true`. No reserva ni retiene nada:
         *     cuando se libera un cupo, el servidor se lo ofrece a la primera persona en la lista por
         *     `waitlistOfferMinutes` y le avisa por su canal de contacto; si no lo acepta a tiempo pasa a la siguiente. Con
         *     la misma `Idempotency-Key` devuelve la entrada ya creada (200). Lista de espera desactivada: 422
         *     `waitlist_disabled`; horario que sí tiene cupo: 409 `slot_available` (debe reservar directamente).
         */
        post: operations["joinServiceWaitlist"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/waitlist/{id}/access-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Intercambiar el token de acceso a una entrada de la lista de espera por una cookie de sesión corta httpOnly */
        post: operations["createWaitlistAccessSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/waitlist/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Consulta pública del estado de una entrada de la lista de espera */
        get: operations["getStoreWaitlistEntry"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/waitlist/{id}/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Aceptar el cupo ofrecido y convertirlo en una reserva
         * @description Solo con la entrada en `offered` y antes de `offerExpiresAt`. El servidor crea la reserva de forma atómica con
         *     las mismas reglas de `POST /store/bookings` (estado inicial, pago o depósito) y devuelve el mismo resultado.
         *     Oferta vencida, 409 `offer_expired`; cupo ya tomado, 409 `slot_unavailable`; otro estado, 409
         *     `invalid_transition`. Aceptar es una acción explícita de la persona.
         */
        post: operations["acceptWaitlistOffer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/waitlist/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Salir de la lista de espera o rechazar la oferta */
        post: operations["cancelStoreWaitlistEntry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/assistant/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enviar mensaje al asistente de ventas (Respuesta streaming SSE) */
        post: operations["sendAssistantMessage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/assistant/handoff": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Solicitar atención por parte de un asesor humano */
        post: operations["requestAssistantHandoff"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/assistant/conversations/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Suscripción SSE en tiempo real a la conversación del asistente */
        get: operations["listenAssistantEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Canal SSE en tiempo real para eventos del panel */
        get: operations["listenPanelEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @enum {string} */
        CatalogProductStatus: "draft" | "active" | "archived";
        CatalogCategory: {
            id: string;
            name: string;
            image?: components["schemas"]["StoreCategoryImage"] | null;
        };
        CatalogCollection: {
            id: string;
            name: string;
            productCount: number;
        };
        CatalogProductImage: {
            /** Format: uri */
            url: string;
            altText: string;
        };
        CatalogProductVariant: {
            id: string;
            title: string;
            sku: string;
            priceCop: number;
            compareAtPriceCop: number | null;
            quantity: number;
            options: string[];
        };
        CatalogProductVariantInput: {
            title: string;
            sku: string;
            priceCop: number;
            compareAtPriceCop: number | null;
            quantity: number;
            options: string[];
        };
        CatalogProductInput: {
            title: string;
            slug: string;
            descriptionHtml: string;
            status: components["schemas"]["CatalogProductStatus"];
            categoryId: string | null;
            collectionIds: string[];
            tags: string[];
            images: components["schemas"]["CatalogProductImage"][];
            seoTitle: string;
            seoDescription: string;
            optionNames: string[];
            variants: components["schemas"]["CatalogProductVariantInput"][];
            trackInventory: boolean;
        };
        CatalogProduct: {
            id: string;
            title: string;
            slug: string;
            descriptionHtml: string;
            status: components["schemas"]["CatalogProductStatus"];
            categoryId: string | null;
            collectionIds: string[];
            tags: string[];
            images: components["schemas"]["CatalogProductImage"][];
            seoTitle: string;
            seoDescription: string;
            optionNames: string[];
            variants: components["schemas"]["CatalogProductVariant"][];
            trackInventory: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        StoreSettings: {
            appearance: components["schemas"]["StoreAppearance"];
            publishedAppearance: components["schemas"]["StoreAppearance"];
            /**
             * @example draft
             * @enum {string}
             */
            status: "draft" | "published" | "suspended";
            suspendedReason?: string | null;
            /** @example modas-medellin */
            slug: string;
            /** @example https://modas-medellin.salepilot.co */
            publicUrl: string;
            /**
             * @description Versión para control de concurrencia; se envía de vuelta al guardar.
             * @example 3
             */
            version: number;
            legalData: components["schemas"]["StoreLegalData"];
            policies: components["schemas"]["StorePolicies"];
            /**
             * @description Versión publicada de las políticas de la tienda; se incrementa al guardar cambios.
             * @example 1
             */
            policiesVersion: number;
            /**
             * Format: date-time
             * @description Fecha de publicación de la versión vigente de las políticas.
             * @example 2026-11-05T15:00:00Z
             */
            policiesUpdatedAt: string | null;
            /** @example https://modaestilo.co/pqr */
            pqrChannelUrl: string;
            /** @example https://modaestilo.co/terminos */
            termsUrl: string;
            /** @example https://modaestilo.co/privacidad */
            privacyUrl: string;
            /** @example true */
            assistantEnabled: boolean;
            /**
             * @description Nombre visible del asesor en la tienda; si falta, se usa «Asesor de compras».
             * @example Sofía
             */
            assistantDisplayName?: string | null;
            /**
             * @description Saludo breve del asesor; si falta, se usa el saludo por defecto. Lo escribe el negocio.
             * @example Hola, soy Sofía. Te ayudo a elegir el regalo perfecto.
             */
            assistantWelcomeMessage?: string | null;
            /**
             * Format: date
             * @description Fecha en que un asesor legal validó los textos (YYYY-MM-DD). Sin fecha no se puede publicar.
             * @example 2026-10-20
             */
            legalReviewedDate: string | null;
            readiness: components["schemas"]["StoreReadiness"];
        };
        StoreLegalData: {
            /** @example Moda & Estilo Colombia S.A.S. */
            companyName: string;
            /** @example 900.123.456-7 */
            nit: string;
            /** @example Carrera 7 */
            address: string;
            /** @example +576013000000 */
            phone: string;
            /**
             * Format: email
             * @example atencion@modaestilo.co
             */
            supportEmail: string;
            /**
             * @description Régimen tributario en Colombia (Registro Único Tributario, DIAN)
             * @example no_responsible_iva
             * @enum {string}
             */
            taxRegime?: "no_responsible_iva" | "responsible_iva" | "simple_regime";
            /**
             * @description Nombre de la copia del RUT subida; vacío o ausente si no hay
             * @example RUT_2026.pdf
             */
            rutFileName?: string;
            /**
             * @description URL de la copia del RUT (la entrega el servidor al subirla)
             * @example https://cdn.ejemplo.co/rut/RUT_2026.pdf
             */
            rutFileUrl?: string;
        };
        StorePolicies: {
            terms: string;
            privacy: string;
            shipping: string;
            returns: string;
            warranty: string;
            rightOfWithdrawal: string;
            paymentReversal: string;
            pqr: string;
        };
        StoreReadiness: {
            isReady: boolean;
            items: {
                /**
                 * @description `legal_data` exige razón social, NIT, dirección, teléfono y correo de atención. La copia del RUT
                 *     no cuenta: es opcional (aprobado 2026-11-05) y el panel solo recuerda subirla.
                 * @enum {string}
                 */
                key: "legal_data" | "legal_review" | "policies" | "delivery_method" | "payment_method" | "visible_product";
                isMet: boolean;
            }[];
        };
        /** @enum {string} */
        PaymentProviderId: "wompi" | "mercadopago";
        /** @description Estado de una pasarela. Nunca incluye llaves ni secretos. */
        StorePaymentProvider: {
            provider: components["schemas"]["PaymentProviderId"];
            /** @enum {string} */
            status: "not_connected" | "connected" | "invalid_credentials";
            /**
             * @description Modo de la cuenta conectada; `null` si no está conectada.
             * @enum {string|null}
             */
            mode: "test" | "live" | null;
            /**
             * @description Últimos 4 caracteres de la llave pública, para reconocer la cuenta.
             * @example …a1b2
             */
            keyHint: string | null;
            /** Format: date-time */
            lastVerifiedAt: string | null;
        };
        /** @description Solo escritura. El servidor las cifra por campo y no las devuelve nunca. */
        WompiCredentialsInput: {
            /** @example pub_test_abc123 */
            publicKey: string;
            /** @example prv_test_abc123 */
            privateKey: string;
            /** @description Secreto de eventos con el que se firma el webhook. */
            eventsSecret: string;
            /** @description Secreto de integridad con el que se firma la referencia del cobro. */
            integritySecret: string;
        };
        BankTransferPayment: {
            isEnabled: boolean;
            bankName: string;
            accountNumber: string;
            holderName: string;
            instructions: string;
        };
        CashOnDeliveryPayment: {
            isEnabled: boolean;
            instructions: string;
        };
        StoreManualPayments: {
            bankTransfer: components["schemas"]["BankTransferPayment"];
            cashOnDelivery: components["schemas"]["CashOnDeliveryPayment"];
        };
        StorePaymentSettings: {
            providers: components["schemas"]["StorePaymentProvider"][];
            manualMethods: components["schemas"]["StoreManualPayments"];
            /**
             * Format: uri
             * @description Dirección de eventos de esta tienda (`/webhooks/pagos/:tenantId`) que se pega en el panel de la pasarela.
             * @example https://api.salepilot.co/webhooks/pagos/tnt_01
             */
            webhookUrl: string;
        };
        StoreRutFile: {
            /** @example RUT_2026.pdf */
            rutFileName: string;
            /** @example https://cdn.ejemplo.co/rut/RUT_2026.pdf */
            rutFileUrl: string;
        };
        StoreAppearanceImage: {
            /** @example https://cdn.ejemplo.co/tienda/hero.webp */
            url: string;
            /**
             * @description Texto alternativo obligatorio (la imagen decorativa no se admite en esta fase).
             * @example Vitrina con chaquetas de cuero
             */
            alt: string;
            width: number;
            height: number;
            /** @description Punto focal horizontal para el recorte responsive (0 izquierda, 1 derecha). */
            focalX: number;
            focalY: number;
        };
        /**
         * @description Textos de las secciones, escritos por el negocio (la IA no los inventa). Todo es opcional: una sección
         *     sin su texto no se muestra en la tienda.
         */
        StoreAppearanceContent: {
            /**
             * @description Opiniones de clientes de la sección "Opiniones" (aprobado 2026-11-05). Texto simple escrito o autorizado por
             *     el negocio: sin calificaciones, estrellas ni cifras. Solo se publican si `testimonialsConfirmed` es true.
             */
            testimonials: {
                quote: string;
                author: string;
            }[];
            /**
             * @description El propietario confirmó que las opiniones son reales y que cada persona autorizó publicarlas. Con opiniones
             *     escritas y sin esta confirmación, el servidor rechaza guardar (422, details.fields).
             */
            testimonialsConfirmed: boolean;
            /**
             * @description Preguntas frecuentes de la sección "Preguntas frecuentes" (aprobado 2026-11-05). Texto simple escrito por el
             *     negocio, sin HTML ni enlaces; la IA no las inventa. Sin preguntas la sección no se muestra.
             */
            faq: {
                question: string;
                answer: string;
            }[];
            /**
             * @description Anuncio de la franja superior de la tienda (Fase 2 del editor, aprobado 2026-11-05). Texto simple escrito
             *     por el negocio, sin enlaces ni HTML. Vacío o null = no se muestra franja. Convive con el aviso de envíos.
             */
            announcement: string | null;
            /** @description Titular de la portada; si es null se usa el nombre del negocio. */
            heroTitle: string | null;
            heroSubtitle: string | null;
            storyTitle: string | null;
            storyBody: string | null;
            /** @description Pasos de la sección "Cómo funciona". */
            steps: {
                title: string;
                description: string;
            }[];
        };
        StoreAppearanceUpload: {
            /** @example https://cdn.ejemplo.co/tienda/hero.webp */
            url: string;
            width: number;
            height: number;
        };
        StoreMediaAsset: {
            /** @example media_01J... */
            id: string;
            /** @example https://cdn.ejemplo.co/tienda/hero.webp */
            url: string;
            /** @example portada.webp */
            fileName: string;
            width: number;
            height: number;
            /** Format: date-time */
            createdAt: string;
        };
        StoreMediaLibrary: {
            items: components["schemas"]["StoreMediaAsset"][];
        };
        /**
         * @description Apariencia de la tienda pública. Solo valores curados: el servidor rechaza colores sin contraste AA
         *     (texto sobre el primario y primario sobre la superficie clara; la tienda no tiene modo oscuro), fuentes fuera de la
         *     lista y secciones que la plantilla no admite. Sin CSS libre.
         */
        StoreAppearance: {
            /**
             * @description Logos de marcas, aliados o medios de pago de la sección "Marcas y aliados" (aprobado 2026-11-05). Los sube el
             *     propietario con `POST /store-settings/appearance/images` (kind partner); el nombre sirve de texto alternativo.
             *     Solo se admiten los que el negocio puede mostrar: el servidor no valida derechos de marca.
             */
            partners: {
                name: string;
                /** @example https://cdn.ejemplo.co/tienda/partner-1.webp */
                url: string;
                width: number;
                height: number;
            }[];
            /**
             * @description Estilo de la portada. `template` deja que la plantilla elegida decida; los demás son valores curados.
             * @enum {string}
             */
            heroVariant: "template" | "compact" | "banner" | "image" | "split";
            /** @description Valores iniciales del catálogo de la tienda (aprobado 2026-11-05). */
            listing: {
                /**
                 * @description Orden con el que entra el cliente al catálogo y a la búsqueda cuando la URL no trae uno.
                 * @enum {string}
                 */
                defaultSort: "popular" | "newest" | "price_asc" | "price_desc";
            };
            /** @description Opciones curadas del carrito (aprobado 2026-11-05). Totales, líneas y botón de pago no se pueden ocultar. */
            cart: {
                /** @description Muestra productos del catálogo bajo el carrito vacío. */
                showSuggestions: boolean;
            };
            /** @description Opciones curadas de la ficha de producto. Precio, variantes, aviso legal y retracto nunca se pueden ocultar. */
            product: {
                /** @description Muestra la sección de productos relacionados al pie de la ficha. */
                showRelated: boolean;
            };
            /**
             * @description essential = catálogo denso; showcase = vitrina visual; services = servicios con agenda.
             * @enum {string}
             */
            templateId: "essential" | "showcase" | "services";
            colors: {
                /** @example #1d4ed8 */
                primary: string;
                accent: string | null;
            };
            /**
             * @description Par titulares/cuerpo autoalojado. Las familias concretas viven en el front (docs/decisiones.md).
             * @enum {string}
             */
            fontPairId: "system" | "humanist" | "geometric" | "editorial" | "rounded" | "compact";
            /** @enum {string} */
            radius: "none" | "sm" | "md" | "lg";
            /** @enum {string} */
            density: "compact" | "comfortable";
            /** @description Secciones del inicio en el orden elegido por el negocio. La plantilla define cuáles existen y cuáles son obligatorias; el orden es libre. */
            sections: {
                /** @enum {string} */
                key: "hero" | "categories" | "featured" | "story" | "how_it_works" | "testimonials" | "partners" | "faq" | "contact" | "policies";
                enabled: boolean;
            }[];
            content: components["schemas"]["StoreAppearanceContent"];
            logo: components["schemas"]["StoreAppearanceImage"] | null;
            hero: components["schemas"]["StoreAppearanceImage"] | null;
            story: components["schemas"]["StoreAppearanceImage"] | null;
        };
        StoreSettingsUpdate: {
            appearance?: components["schemas"]["StoreAppearance"];
            /** @example 3 */
            version: number;
            legalData: components["schemas"]["StoreLegalData"];
            policies: components["schemas"]["StorePolicies"];
            pqrChannelUrl: string;
            termsUrl: string;
            privacyUrl: string;
            assistantEnabled: boolean;
            assistantDisplayName?: string | null;
            assistantWelcomeMessage?: string | null;
            /** Format: date */
            legalReviewedDate: string | null;
        };
        StoreAppearanceUpdate: {
            /** @example 3 */
            version: number;
            appearance: components["schemas"]["StoreAppearance"];
        };
        StoreAppearanceVersion: {
            /** @example apv_0007 */
            id: string;
            /** Format: date-time */
            publishedAt: string;
            /** @example Marvin */
            publishedByName: string;
            /** @description Es la versión que hoy sirve la tienda pública. */
            isCurrent: boolean;
        };
        StoreAppearanceVersionList: {
            items: components["schemas"]["StoreAppearanceVersion"][];
        };
        StorePolicyVersion: {
            /** @example polv_0003 */
            id: string;
            /** @example 3 */
            version: number;
            /** Format: date-time */
            publishedAt: string;
            /** @example Carlos Mendoza */
            publishedByName: string;
            /** @description Es la versión que hoy acepta el checkout. */
            isCurrent: boolean;
        };
        StorePolicyVersionList: {
            items: components["schemas"]["StorePolicyVersion"][];
        };
        StorePolicyRestore: {
            /**
             * @description Versión de la configuración para control de concurrencia.
             * @example 4
             */
            version: number;
        };
        StoreAppearanceRestore: {
            /** @example 3 */
            version: number;
        };
        TeamInvitation: {
            /** @example inv_9001 */
            id: string;
            /** Format: email */
            email: string;
            /** @enum {string} */
            role: "admin" | "agent" | "viewer";
            /** @enum {string} */
            status: "pending" | "accepted" | "expired" | "revoked";
            invitedByName: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            expiresAt: string;
        };
        SignupRequest: {
            /**
             * Format: email
             * @example invitado@ejemplo.co
             */
            email: string;
            /** @example captcha_token_abc123 */
            captchaToken: string;
        };
        NeutralAuthResponse: {
            /** @example Si el correo puede recibir un código, lo enviaremos. */
            message: string;
        };
        AuthSession: {
            /** @example <access-token> */
            accessToken: string;
            /**
             * @description Segundos de vigencia del access token desde que se emite.
             * @example 900
             */
            expiresIn: number;
            user: components["schemas"]["User"];
        };
        AuthProfile: components["schemas"]["User"] & {
            memberships: {
                /** @example ten_8811 */
                tenantId: string;
                /** @example Modas Medellín */
                name: string;
                /**
                 * @example owner
                 * @enum {string}
                 */
                role: "owner" | "admin" | "agent" | "viewer";
            }[];
            /** @example ten_8811 */
            activeTenantId: string;
            methods: {
                /** @example true */
                password: boolean;
                /** @example false */
                google: boolean;
                /** @description Identidades vinculadas; id es opaco e interno, nunca el subject del proveedor. */
                identities: {
                    /** @example idn_1001 */
                    id: string;
                    /**
                     * @example google
                     * @enum {string}
                     */
                    provider: "google";
                }[];
            };
            onboarding: {
                /**
                 * @example in_progress
                 * @enum {string}
                 */
                status: "not_started" | "in_progress" | "completed";
            };
        };
        ApiError: {
            /** @example plan_limit_reached */
            code: string;
            /** @example Has alcanzado el límite mensual de conversaciones de tu plan actual. */
            message: string;
            /**
             * @example {
             *       "metric": "messages_month",
             *       "currentUsage": 1000,
             *       "planLimit": 1000
             *     }
             */
            details?: {
                [key: string]: unknown;
            };
            /** @example req_abc123xyz */
            requestId: string;
        };
        User: {
            /** @example usr_1001 */
            id: string;
            /**
             * Format: email
             * @example invitado@ejemplo.co
             */
            email: string;
            /** @example Invitado */
            fullName: string;
            /**
             * @example owner
             * @enum {string}
             */
            role: "owner" | "admin" | "agent" | "viewer";
            /** @example ten_8811 */
            tenantId: string;
            /** @example Modas Medellín S.A.S. */
            companyName: string;
            avatarUrl?: string | null;
        };
        Conversation: {
            /** @example conv_1001 */
            id: string;
            /** @example con_5001 */
            contactId: string;
            /** @example María Paula Torres */
            contactName: string;
            /** @example +573001234567 */
            contactPhone: string;
            /**
             * @example whatsapp
             * @enum {string}
             */
            channel: "whatsapp" | "instagram" | "messenger" | "webchat" | "store_assistant";
            /**
             * @example bot_active
             * @enum {string}
             */
            status: "bot_active" | "waiting_agent" | "agent_active" | "closed";
            /** @example usr_1002 */
            assigneeId?: string | null;
            /** @example 0 */
            unreadCount: number;
            /** @example 2026-10-22T14:30:00Z */
            lastMessageAt: string;
            /** @example ¿Tienen envíos disponibles para Cali? */
            lastMessagePreview: string;
            /**
             * @description Dirección del último mensaje; inbound identifica conversaciones pendientes de respuesta.
             * @example inbound
             * @enum {string}
             */
            lastMessageDirection: "inbound" | "outbound";
            /** @enum {string|null} */
            handoffReason?: "keyword" | "repeated_failure" | "complaint" | "customer_request" | null;
            /**
             * @description El cliente pidió una persona fuera del horario del equipo humano. La conversación no se transfirió: sigue con el bot y queda pendiente para que el equipo la retome al abrir.
             * @example false
             */
            handoffDeferred: boolean;
            /**
             * @description El bot permite agendar una devolución de llamada para esta conversación diferida.
             * @example true
             */
            callbackAvailable: boolean;
            /**
             * Format: date-time
             * @description Momento en que se agendó la devolución de llamada; `null` si todavía no se ha solicitado.
             * @example null
             */
            callbackRequestedAt: string | null;
            /**
             * Format: date-time
             * @description Fecha y hora en que el equipo debe llamar al cliente; `null` si no hay devolución agendada.
             * @example 2026-11-02T10:00:00-05:00
             */
            callbackPreferredAt: string | null;
            /** @example 2026-10-23T14:30:00Z */
            whatsappWindowEndsAt?: string | null;
            /**
             * @example [
             *       "cliente_nuevo",
             *       "interesado_chaquetas"
             *     ]
             */
            tags: string[];
        };
        Message: {
            /** @example msg_7001 */
            id: string;
            /** @example conv_1001 */
            conversationId: string;
            /**
             * @example inbound
             * @enum {string}
             */
            direction: "inbound" | "outbound";
            /**
             * @example customer
             * @enum {string}
             */
            author: "customer" | "bot" | "agent" | "system";
            /**
             * @description `order_event` es un aviso de sistema (`author: system`, `direction: outbound`) que el servidor inserta en la
             *     conversación de origen de un pedido cuando se crea, cambia de estado o cambia su pago. Nunca se envía al
             *     cliente por el canal. El panel lo dibuja con `orderEvent` y su propio catálogo de textos; `content` es solo
             *     un respaldo legible para exportaciones y registros. `booking_event` es el equivalente para reservas
             *     (agenda): mismo trato, con `bookingEvent` como carga estructurada. `waitlist_event` es el de la lista de
             *     espera, con `waitlistEvent`.
             * @example text
             * @enum {string}
             */
            type: "text" | "image" | "audio" | "video" | "document" | "location" | "interactive_buttons" | "interactive_list" | "template" | "order_event" | "booking_event" | "waitlist_event";
            /** @example Hola, quiero saber más sobre la chaqueta de cuero negra. */
            content: string;
            mediaUrl?: string | null;
            /**
             * @example read
             * @enum {string|null}
             */
            deliveryStatus?: "pending" | "sent" | "delivered" | "read" | "failed" | null;
            failureCode?: string | null;
            /** @description Datos estructurados del aviso. Solo viene cuando `type` es `order_event`; en los demás mensajes es `null` o no viene. */
            orderEvent?: components["schemas"]["MessageOrderEvent"] | null;
            /** @description Datos estructurados del aviso. Solo viene cuando `type` es `booking_event`; en los demás mensajes es `null` o no viene. */
            bookingEvent?: components["schemas"]["MessageBookingEvent"] | null;
            /** @description Datos estructurados del aviso. Solo viene cuando `type` es `waitlist_event`; en los demás mensajes es `null` o no viene. */
            waitlistEvent?: components["schemas"]["MessageWaitlistEvent"] | null;
            /** @example 2026-10-22T14:30:00Z */
            createdAt: string;
        };
        /**
         * @description Qué pasó con un pedido, tal como lo calcula el servidor. El bot no confirma ventas: este aviso solo refleja el
         *     estado real del pedido y se emite únicamente para pedidos con `Order.conversationId` igual a la conversación.
         */
        MessageOrderEvent: {
            /** @example ord_9001 */
            orderId: string;
            /** @example PED-000123 */
            orderNumber: string;
            /**
             * @example status_changed
             * @enum {string}
             */
            kind: "created" | "status_changed" | "payment_changed";
            /**
             * @example shipped
             * @enum {string}
             */
            orderStatus: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
            /**
             * @description Estado anterior; `null` cuando `kind` es `created`.
             * @example preparing
             * @enum {string|null}
             */
            previousOrderStatus?: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned" | null;
            /**
             * @example paid
             * @enum {string}
             */
            paymentStatus: "pending" | "authorized" | "paid" | "failed" | "expired" | "pay_on_delivery" | "refunded" | "partially_refunded";
            /**
             * @description Pago anterior; `null` cuando `kind` es `created`.
             * @example pending
             * @enum {string|null}
             */
            previousPaymentStatus?: "pending" | "authorized" | "paid" | "failed" | "expired" | "pay_on_delivery" | "refunded" | "partially_refunded" | null;
        };
        /**
         * @description `pending_payment` espera el pago en línea y retiene el cupo `paymentHoldMinutes`; vencido pasa a `expired`.
         *     `pending_confirmation` espera que el negocio confirme (modo manual). `confirmed` ya tiene el cupo asegurado.
         *     `completed`, `no_show`, `cancelled` y `expired` son finales. Las transiciones las valida el servidor.
         * @example confirmed
         * @enum {string}
         */
        BookingStatus: "pending_payment" | "pending_confirmation" | "confirmed" | "completed" | "no_show" | "cancelled" | "expired";
        /**
         * @description `none`: el servicio no se cobra por la tienda. `online`: se paga todo al reservar con la pasarela alojada (el
         *     front nunca captura datos de tarjeta). `deposit`: se paga en línea un porcentaje (`depositPercent`) al reservar
         *     y el saldo en el lugar. `on_site`: se paga todo en el lugar y la tienda lo dice antes de reservar.
         * @example on_site
         * @enum {string}
         */
        BookingPaymentMode: "none" | "online" | "deposit" | "on_site";
        /**
         * @example pay_on_site
         * @enum {string}
         */
        BookingPaymentStatus: "not_required" | "pending" | "deposit_pending" | "deposit_paid" | "paid" | "pay_on_site" | "failed" | "expired" | "partially_refunded" | "refunded";
        /**
         * @description Hora local de America/Bogota, HH:mm de 24 horas.
         * @example 09:00
         */
        BookingClockTime: string;
        BookingInterval: {
            start: components["schemas"]["BookingClockTime"];
            end: components["schemas"]["BookingClockTime"];
        };
        /** @description Horario de atención de un día de la semana. Sin intervalos, el día está cerrado. */
        BookingDayHours: {
            /**
             * @description Día ISO 8601, 1 lunes a 7 domingo.
             * @example 1
             */
            weekday: number;
            intervals: components["schemas"]["BookingInterval"][];
        };
        /** @description Cierre de uno o más días completos (festivo, vacaciones). Ambas fechas incluidas. */
        BookingClosureInput: {
            /**
             * Format: date
             * @example 2026-12-24
             */
            startDate: string;
            /**
             * Format: date
             * @example 2026-12-25
             */
            endDate: string;
            /** @example Navidad */
            reason: string | null;
        };
        BookingClosure: components["schemas"]["BookingClosureInput"] & {
            /** @example clo_101 */
            id: string;
        };
        /** @description Reglas de la agenda comunes a la lectura y a la escritura. */
        BookingRules: {
            /**
             * @description Cada cuántos minutos puede empezar una cita.
             * @example 30
             * @enum {integer}
             */
            slotIntervalMinutes: 5 | 10 | 15 | 20 | 30 | 60;
            /**
             * @description Antelación mínima para reservar desde la tienda.
             * @example 120
             */
            leadTimeMinutes: number;
            /**
             * @description Hasta cuántos días hacia adelante se puede reservar.
             * @example 60
             */
            horizonDays: number;
            /**
             * @description `automatic` confirma al reservar (o al pagar); `manual` deja la reserva en `pending_confirmation`.
             * @example automatic
             * @enum {string}
             */
            confirmationMode: "automatic" | "manual";
            /**
             * @description Horas antes del inicio hasta las que la persona puede cancelar sola. 0 = hasta el inicio.
             * @example 24
             */
            cancellationWindowHours: number;
            /**
             * @description Minutos que se retiene el cupo mientras se espera el pago en línea.
             * @example 15
             */
            paymentHoldMinutes: number;
            /**
             * @description Horas antes del inicio hasta las que la persona puede reprogramar sola. 0 = hasta el inicio.
             * @example 24
             */
            rescheduleWindowHours: number;
            /**
             * @description Cuántas veces puede reprogramar sola una misma reserva. 0 desactiva la reprogramación desde la tienda.
             * @example 2
             */
            maxReschedulesPerBooking: number;
            /**
             * @description Permite entrar a la lista de espera de los horarios llenos.
             * @example true
             */
            waitlistEnabled: boolean;
            /**
             * @description Minutos que dura una oferta de cupo antes de pasar a la siguiente persona.
             * @example 60
             */
            waitlistOfferMinutes: number;
            /** @description Siete elementos, uno por día ISO (1 a 7), en orden. */
            weeklyHours: components["schemas"]["BookingDayHours"][];
        };
        BookingSettingsUpdate: components["schemas"]["BookingRules"] & {
            /**
             * @description Versión para control de concurrencia; se envía de vuelta al guardar (409 `version_conflict`).
             * @example 2
             */
            version: number;
            closures: components["schemas"]["BookingClosureInput"][];
        };
        BookingSettings: components["schemas"]["BookingRules"] & {
            /** @example 2 */
            version: number;
            /**
             * @description Zona horaria de la agenda. Es fija (Colombia no tiene horario de verano) y no se edita.
             * @example America/Bogota
             * @enum {string}
             */
            timezone: "America/Bogota";
            closures: components["schemas"]["BookingClosure"][];
        };
        BookableServiceUpdate: {
            /** @example true */
            isEnabled: boolean;
            /** @example 45 */
            durationMinutes: number;
            /**
             * @description Margen libre después de cada cita antes de la siguiente.
             * @example 15
             */
            bufferMinutes: number;
            /**
             * @description Cuántas personas se atienden a la vez en el mismo horario (1 = una cita a la vez). Solo aplica sin profesionales; con profesionales cada uno atiende una cita a la vez.
             * @example 1
             */
            capacityPerSlot: number;
            /**
             * @description Máximo de personas en una sola reserva; no puede superar `capacityPerSlot`.
             * @example 1
             */
            maxParticipantsPerBooking: number;
            paymentMode: components["schemas"]["BookingPaymentMode"];
            /**
             * @description Porcentaje del total que se paga en línea al reservar. Obligatorio con `paymentMode: deposit` (422 si falta) y `null` en los demás.
             * @example null
             */
            depositPercent: number | null;
            /** @description Profesionales que hacen este servicio. Vacío = sin profesionales (se usa `capacityPerSlot`). Con profesionales la persona puede elegir uno o dejar que el servidor asigne. */
            professionalIds: string[];
            /**
             * @description Permite reservar varias citas repetidas (`BookingRecurrence`). No se admite con `paymentMode` `online` o `deposit`.
             * @example false
             */
            allowsRecurrence: boolean;
        };
        BookableService: components["schemas"]["BookableServiceUpdate"] & {
            /** @example prd_301 */
            productId: string;
            /** @example Corte de cabello */
            productName: string;
            /** @example corte-de-cabello */
            productSlug: string;
            /**
             * @description Precio por persona del catálogo, con impuestos. Mismo formato que `Order.totalCop`; el total lo calcula el servidor.
             * @example 4500000
             */
            priceCop: number;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            updatedAt: string;
        };
        /** @description Reserva en el panel. `startsAt`/`endsAt` son instantes con desfase; se muestran en America/Bogota. */
        Booking: {
            /** @example bk_7001 */
            id: string;
            /** @example RES-000123 */
            bookingNumber: string;
            status: components["schemas"]["BookingStatus"];
            /** @example prd_301 */
            productId: string;
            /** @example Corte de cabello */
            serviceName: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:45:00-05:00
             */
            endsAt: string;
            /** @example 1 */
            participants: number;
            /** @example con_5001 */
            contactId: string;
            /** @example María Paula Torres */
            contactName: string;
            /** @example +573001234567 */
            contactPhone: string;
            /** @description Nota de la persona al reservar. */
            notes: string | null;
            /**
             * @description `store` (botón Reservar), `assistant` (nació en una conversación, con acción explícita de la persona) o `panel`.
             * @example store
             * @enum {string}
             */
            source: "store" | "assistant" | "panel";
            /**
             * @description Conversación de origen; `null` si llegó directo desde la tienda o el panel.
             * @example conv_1001
             */
            conversationId: string | null;
            /**
             * @description Total con impuestos de toda la reserva (precio por persona × participantes).
             * @example 4500000
             */
            totalCop: number;
            paymentMode: components["schemas"]["BookingPaymentMode"];
            paymentStatus: components["schemas"]["BookingPaymentStatus"];
            /**
             * @description Profesional asignado; `null` en servicios sin profesionales.
             * @example pro_201
             */
            professionalId: string | null;
            /** @example Camila Rojas */
            professionalName: string | null;
            /**
             * @description Serie recurrente a la que pertenece; `null` si es una reserva suelta.
             * @example null
             */
            seriesId: string | null;
            /**
             * @description Posición en la serie (desde 1).
             * @example null
             */
            seriesIndex: number | null;
            /** @example null */
            seriesTotal: number | null;
            /**
             * @description Cuántas veces se reprogramó (por la persona o por el negocio).
             * @example 0
             */
            rescheduleCount: number;
            /**
             * @description Parte que se paga en línea al reservar (0 si no es de depósito ni de pago en línea; con pago en línea es el total).
             * @example 0
             */
            depositCop: number;
            /**
             * @description Parte que se paga en el lugar.
             * @example 4500000
             */
            balanceCop: number;
            /**
             * @description Lo ya devuelto. El servidor decide si procede un reembolso; el panel solo lo refleja.
             * @example 0
             */
            refundedCop: number;
            /**
             * @example null
             * @enum {string|null}
             */
            cancelledBy: "customer" | "business" | "system" | null;
            cancelReason: string | null;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            updatedAt: string;
        };
        /** @description Reserva creada por el panel. Se identifica a la persona por `contactId` o con `customer` (el servidor crea el contacto). */
        BookingCreate: {
            /** @example prd_301 */
            productId: string;
            /**
             * Format: date-time
             * @description Debe ser uno de los horarios que calcula el servidor.
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /** @example 1 */
            participants: number;
            /**
             * @description Profesional que atiende; `null` deja que el servidor asigne uno libre (o ninguno si el servicio no tiene).
             * @example null
             */
            professionalId?: string | null;
            recurrence?: components["schemas"]["BookingRecurrence"] | null;
            /** @example con_5001 */
            contactId?: string | null;
            customer?: components["schemas"]["BookingCustomer"] | null;
            notes?: string | null;
        };
        BookingCustomer: {
            /** @example María Paula Torres */
            fullName: string;
            /**
             * @description Teléfono en formato internacional (+57…).
             * @example +573001234567
             */
            phone: string;
            /**
             * Format: email
             * @example maria@ejemplo.co
             */
            email?: string | null;
        };
        BookingStatusUpdate: {
            /**
             * @example confirmed
             * @enum {string}
             */
            status: "confirmed" | "cancelled" | "completed" | "no_show";
            /** @description Obligatorio al cancelar (422 si falta). */
            reason?: string | null;
        };
        BookingReschedule: {
            /**
             * Format: date-time
             * @example 2026-11-04T10:00:00-05:00
             */
            startsAt: string;
            /** @description Otro profesional para el nuevo horario. Si no viene, se conserva el actual. */
            professionalId?: string | null;
        };
        StoreSlot: {
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:45:00-05:00
             */
            endsAt: string;
            /**
             * @description Personas que aún caben en ese horario. 0 = lleno (solo viene con `includeFull`).
             * @example 1
             */
            remainingCapacity: number;
            /** @description Profesionales libres en ese horario. Vacío en servicios sin profesionales. */
            professionalIds: string[];
            /**
             * @description El horario está lleno y se puede entrar a la lista de espera (`waitlistEnabled`).
             * @example false
             */
            canJoinWaitlist: boolean;
        };
        StoreAvailability: {
            /** @enum {string} */
            timezone: "America/Bogota";
            slots: components["schemas"]["StoreSlot"][];
        };
        /** @description Reglas de reserva de un servicio que la ficha muestra antes de elegir horario. Solo viene si el servicio tiene la reserva activa. */
        StoreBookingInfo: {
            /** @example 45 */
            durationMinutes: number;
            /** @example 1 */
            maxParticipantsPerBooking: number;
            paymentMode: components["schemas"]["BookingPaymentMode"];
            /** @enum {string} */
            confirmationMode: "automatic" | "manual";
            /** @example 24 */
            cancellationWindowHours: number;
            /** @example 24 */
            rescheduleWindowHours: number;
            /** @example 2 */
            maxReschedulesPerBooking: number;
            /**
             * @description Porcentaje que se paga en línea cuando `paymentMode` es `deposit`; `null` en los demás.
             * @example null
             */
            depositPercent: number | null;
            /** @example false */
            allowsRecurrence: boolean;
            /** @example true */
            waitlistEnabled: boolean;
            /** @description Profesionales activos que hacen el servicio. Vacío = no se elige profesional. */
            professionals: components["schemas"]["StoreProfessional"][];
        };
        StoreBookingCreate: {
            /** @example prd_301 */
            productId: string;
            /**
             * Format: date-time
             * @description Uno de los horarios devueltos por la disponibilidad.
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /** @example 1 */
            participants: number;
            /** @description Profesional elegido; `null` deja que el servidor asigne uno libre. */
            professionalId?: string | null;
            /** @description Repetir la cita; solo si `StoreBookingInfo.allowsRecurrence`. Se crea todo o nada. */
            recurrence?: components["schemas"]["BookingRecurrence"] | null;
            customer: components["schemas"]["BookingCustomer"];
            notes?: string | null;
            /**
             * @description Debe ser `true`: la persona acepta la política de tratamiento de datos antes de reservar.
             * @constant
             */
            acceptedPrivacy: true;
            /**
             * @description Conversación del asistente de la que viene la persona; el servidor marca la reserva con `source: assistant`.
             * @example conv_1001
             */
            conversationId?: string | null;
        };
        /** @description Vista pública de una reserva (solo con la sesión de acceso). Sin datos de otras personas. */
        StoreBooking: {
            /** @example bk_7001 */
            id: string;
            /** @example RES-000123 */
            bookingNumber: string;
            status: components["schemas"]["BookingStatus"];
            /** @example Corte de cabello */
            serviceName: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:45:00-05:00
             */
            endsAt: string;
            /** @example 1 */
            participants: number;
            /** @example 4500000 */
            totalCop: number;
            paymentMode: components["schemas"]["BookingPaymentMode"];
            paymentStatus: components["schemas"]["BookingPaymentStatus"];
            /**
             * @description Slug del servicio, para volver a consultar su disponibilidad al reprogramar.
             * @example corte-de-cabello
             */
            serviceSlug: string;
            /** @example Camila Rojas */
            professionalName: string | null;
            /**
             * @description Lo que se paga en línea al reservar.
             * @example 0
             */
            depositCop: number;
            /**
             * @description Lo que se paga en el lugar.
             * @example 4500000
             */
            balanceCop: number;
            /**
             * @description La calcula el servidor con el estado, el plazo y las reprogramaciones restantes; el front solo la refleja.
             * @example true
             */
            canReschedule: boolean;
            /**
             * Format: date-time
             * @description Último instante para reprogramar sola; `null` si ya no se puede o no aplica.
             */
            rescheduleDeadline: string | null;
            /** @example 2 */
            reschedulesRemaining: number;
            /** @example null */
            seriesId: string | null;
            /** @example null */
            seriesIndex: number | null;
            /** @example null */
            seriesTotal: number | null;
            /**
             * @description La calcula el servidor con el estado y el plazo; el front solo la refleja.
             * @example true
             */
            canCancel: boolean;
            /**
             * Format: date-time
             * @description Último instante para cancelar sola; `null` si ya no se puede o no aplica.
             * @example 2026-11-02T15:00:00-05:00
             */
            cancelDeadline: string | null;
            notes: string | null;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            createdAt: string;
        };
        StoreBookingCreated: {
            booking: components["schemas"]["StoreBooking"];
            /** @description Serie creada cuando la solicitud traía `recurrence`; `booking` es su primera ocurrencia. `null` en las reservas sueltas. */
            series: components["schemas"]["StoreBookingSeries"] | null;
            /**
             * @description Token opaco para abrir la sesión de consulta (`/access-sessions`); también llega por el canal de contacto de la persona.
             * @example bat_12345abcde
             */
            bookingAccessToken: string;
            /**
             * @description Pasarela alojada cuando `paymentMode` es `online`; `null` en los demás casos.
             * @example https://pasarela.ejemplo.co/pay/bk_7001
             */
            paymentUrl: string | null;
        };
        BookingProfessionalUpdate: {
            /** @example Camila Rojas */
            name: string;
            /** @example true */
            isActive: boolean;
            /** @description Horario propio (siete elementos, uno por día ISO). `null` = usa el horario del negocio. */
            weeklyHours: components["schemas"]["BookingDayHours"][] | null;
            /** @description Ausencias del profesional (vacaciones, incapacidad). Ambas fechas incluidas. */
            closures: components["schemas"]["BookingClosureInput"][];
        };
        BookingProfessional: {
            /** @example pro_201 */
            id: string;
            /** @example Camila Rojas */
            name: string;
            /** @example true */
            isActive: boolean;
            weeklyHours: components["schemas"]["BookingDayHours"][] | null;
            closures: components["schemas"]["BookingClosure"][];
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            createdAt: string;
        };
        /**
         * @description Repite la reserva en el mismo día de la semana y la misma hora, contando la primera. Se crea todo o nada: si
         *     alguna ocurrencia no tiene cupo, 409 `series_slot_unavailable` con `details.unavailable` (los inicios sin
         *     cupo) y no se crea ninguna. Todas deben caer dentro del horizonte de reserva (422
         *     `recurrence_outside_horizon`). No se admite con servicios de pago en línea o de depósito (422
         *     `recurrence_requires_on_site_payment`) ni si el servicio no lo permite (422 `recurrence_not_allowed`).
         */
        BookingRecurrence: {
            /**
             * @example weekly
             * @enum {string}
             */
            frequency: "weekly" | "biweekly";
            /** @example 4 */
            occurrences: number;
        };
        StoreProfessional: {
            /** @example pro_201 */
            id: string;
            /** @example Camila Rojas */
            name: string;
        };
        StoreBookingSeries: {
            /** @example ser_901 */
            id: string;
            /** @enum {string} */
            frequency: "weekly" | "biweekly";
            /** @example 4 */
            occurrences: number;
            bookings: components["schemas"]["StoreBooking"][];
        };
        /** @description Lo que se cobra por reservar, en la misma unidad que `Order.totalCop`. */
        StoreQuote: {
            /** @example 1 */
            participants: number;
            /**
             * @description Total con impuestos de toda la reserva.
             * @example 4500000
             */
            totalCop: number;
            /** @example 718487 */
            taxAmountCop: number;
            /**
             * @description Lo que se paga en línea al reservar. 0 si el servicio no es de depósito ni de pago en línea; con pago en línea es el total.
             * @example 0
             */
            depositCop: number;
            /**
             * @description Lo que se paga en el lugar. 0 si todo se paga en línea.
             * @example 4500000
             */
            balanceCop: number;
        };
        /**
         * @description `waiting` espera un cupo. `offered` ya se le ofreció uno hasta `offerExpiresAt`. `booked` aceptó y tiene
         *     reserva. `expired` no respondió a tiempo. `cancelled` salió de la lista o la sacó el negocio.
         * @example waiting
         * @enum {string}
         */
        WaitlistStatus: "waiting" | "offered" | "booked" | "expired" | "cancelled";
        WaitlistEntry: {
            /** @example wl_801 */
            id: string;
            status: components["schemas"]["WaitlistStatus"];
            /** @example prd_301 */
            productId: string;
            /** @example Corte de cabello */
            serviceName: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:45:00-05:00
             */
            endsAt: string;
            /** @example 1 */
            participants: number;
            /**
             * @description Profesional pedido; `null` si le da igual.
             * @example null
             */
            professionalId: string | null;
            professionalName: string | null;
            /** @example con_5001 */
            contactId: string;
            /** @example María Paula Torres */
            contactName: string;
            /** @example +573001234567 */
            contactPhone: string;
            /**
             * @description Lugar en la fila para ese horario; `null` si ya no espera.
             * @example 2
             */
            position: number | null;
            /** Format: date-time */
            offerExpiresAt: string | null;
            /**
             * @description Reserva creada al aceptar la oferta.
             * @example null
             */
            bookingId: string | null;
            /** @example null */
            conversationId: string | null;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-10-30T15:00:00Z
             */
            updatedAt: string;
        };
        StoreWaitlistJoin: {
            /**
             * Format: date-time
             * @description Inicio de un horario lleno que devolvió la disponibilidad.
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /** @example 1 */
            participants: number;
            /** @description Profesional preferido; `null` si le da igual. */
            professionalId?: string | null;
            customer: components["schemas"]["BookingCustomer"];
            /**
             * @description Debe ser `true`: la persona acepta la política de tratamiento de datos y que le avisen por su canal de contacto.
             * @constant
             */
            acceptedPrivacy: true;
            /** @example conv_1001 */
            conversationId?: string | null;
        };
        /** @description Vista pública de una entrada de la lista de espera (solo con la sesión de acceso). */
        StoreWaitlistEntry: {
            /** @example wl_801 */
            id: string;
            status: components["schemas"]["WaitlistStatus"];
            /** @example Corte de cabello */
            serviceName: string;
            /** Format: date-time */
            startsAt: string;
            /** Format: date-time */
            endsAt: string;
            /** @example 1 */
            participants: number;
            professionalName: string | null;
            /** @example 2 */
            position: number | null;
            /** Format: date-time */
            offerExpiresAt: string | null;
            bookingId: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        StoreWaitlistJoined: {
            entry: components["schemas"]["StoreWaitlistEntry"];
            /**
             * @description Token opaco para abrir la sesión de consulta (`/access-sessions`); también llega por el canal de contacto de la persona.
             * @example wat_12345abcde
             */
            waitlistAccessToken: string;
        };
        /**
         * @description Qué pasó con una entrada de la lista de espera, tal como lo calcula el servidor. El asistente no ofrece ni
         *     asigna cupos: este aviso solo refleja el estado real y se emite únicamente para entradas con
         *     `WaitlistEntry.conversationId` igual a la conversación. Nunca se envía al cliente por el canal; la oferta de
         *     cupo a la persona la manda el servidor aparte.
         */
        MessageWaitlistEvent: {
            /** @example wl_801 */
            waitlistId: string;
            /**
             * @example offered
             * @enum {string}
             */
            kind: "joined" | "offered" | "offer_expired" | "booked" | "cancelled";
            status: components["schemas"]["WaitlistStatus"];
            /** @example Corte de cabello */
            serviceName: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @description Hasta cuándo vale la oferta; solo con `kind: offered`.
             */
            offerExpiresAt: string | null;
            /**
             * @description Reserva creada; solo con `kind: booked`.
             * @example null
             */
            bookingId: string | null;
        };
        /**
         * @description Carga del evento `waitlist.updated` del canal `GET /events`. Sirve para refrescar la lista de espera de la
         *     agenda; no contiene datos personales del cliente. Con `conversationId` el servidor crea además un mensaje
         *     `waitlist_event` (`MessageWaitlistEvent`) en esa conversación.
         */
        PanelWaitlistEvent: {
            /** @example wl_801 */
            waitlistId: string;
            /** @example con_5001 */
            contactId: string;
            /** @example null */
            conversationId: string | null;
            status: components["schemas"]["WaitlistStatus"];
            /** Format: date-time */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-10-30T15:05:00Z
             */
            occurredAt: string;
        };
        /**
         * @description Carga de los eventos `booking.created` y `booking.updated` del canal `GET /events`. Sirve para refrescar la
         *     agenda, el detalle y el chat sin recargar; no contiene datos personales del cliente.
         */
        PanelBookingEvent: {
            /** @example bk_7001 */
            bookingId: string;
            /** @example RES-000123 */
            bookingNumber: string;
            /** @example con_5001 */
            contactId: string;
            /** @example conv_1001 */
            conversationId: string | null;
            /**
             * @example status_changed
             * @enum {string}
             */
            kind: "created" | "status_changed" | "rescheduled" | "payment_changed";
            status: components["schemas"]["BookingStatus"];
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
            /**
             * Format: date-time
             * @example 2026-10-30T15:05:00Z
             */
            occurredAt: string;
        };
        /**
         * @description Qué pasó con una reserva, tal como lo calcula el servidor. El asistente no confirma reservas: este aviso solo
         *     refleja el estado real y se emite únicamente para reservas con `Booking.conversationId` igual a la conversación.
         */
        MessageBookingEvent: {
            /** @example bk_7001 */
            bookingId: string;
            /** @example RES-000123 */
            bookingNumber: string;
            /**
             * @example created
             * @enum {string}
             */
            kind: "created" | "status_changed" | "rescheduled" | "payment_changed";
            status: components["schemas"]["BookingStatus"];
            /**
             * @description Estado anterior; `null` cuando `kind` es `created`.
             * @enum {string|null}
             */
            previousStatus?: "pending_payment" | "pending_confirmation" | "confirmed" | "completed" | "no_show" | "cancelled" | "expired" | null;
            /** @example Corte de cabello */
            serviceName: string;
            /**
             * Format: date-time
             * @example 2026-11-03T15:00:00-05:00
             */
            startsAt: string;
        };
        /**
         * @description Carga de los eventos `order.created` y `order.status_changed` del canal `GET /events`. Sirve para refrescar las
         *     pantallas de pedidos y del chat sin recargar; no contiene datos personales del cliente.
         */
        PanelOrderEvent: {
            /** @example ord_9001 */
            orderId: string;
            /** @example PED-000123 */
            orderNumber: string;
            /** @example con_5001 */
            contactId: string;
            /**
             * @description Conversación de origen del pedido; `null` si llegó directo desde la tienda.
             * @example conv_1001
             */
            conversationId: string | null;
            /**
             * @example status_changed
             * @enum {string}
             */
            kind: "created" | "status_changed" | "payment_changed";
            /**
             * @example shipped
             * @enum {string}
             */
            orderStatus: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
            /**
             * @example paid
             * @enum {string}
             */
            paymentStatus: "pending" | "authorized" | "paid" | "failed" | "expired" | "pay_on_delivery" | "refunded" | "partially_refunded";
            /** @example 2026-10-22T15:05:00Z */
            occurredAt: string;
        };
        Contact: {
            /** @example con_5001 */
            id: string;
            /** @example María Paula Torres */
            fullName: string;
            /** @example +573001234567 */
            phone: string;
            /** @example maria.torres@ejemplo.co */
            email?: string | null;
            /** @example whatsapp */
            channel: string;
            /**
             * @example [
             *       "frecuente"
             *     ]
             */
            tags: string[];
            /** @example Prefiere atención por las mañanas */
            notes?: string | null;
            /**
             * @description Dato derivado: lo calcula el servidor desde los pedidos del contacto que cuentan (ver docs/backend/decisiones.md, sección 5C).
             *     El front solo lo muestra; nunca lo calcula ni lo envía.
             * @example 3
             */
            totalOrdersCount: number;
            /**
             * @description Dato derivado en pesos COP, calculado por el servidor con la misma regla que `totalOrdersCount`.
             *     Se recalcula completo (no se incrementa) cuando cambia un pedido del contacto o termina una importación de pedidos.
             * @example 59700000
             */
            totalSpentCop: number;
            /** @example 2026-09-01T10:00:00Z */
            createdAt: string;
        };
        Order: {
            /** @example ord_9001 */
            id: string;
            /** @example PED-000123 */
            orderNumber: string;
            /** @example con_5001 */
            contactId: string;
            /**
             * @description Conversación de la que nació el pedido (bot o asesor). `null` si el pedido llegó directo desde la tienda, sin conversación; el panel no ofrece "Ver conversación" en ese caso.
             * @example conv_1001
             */
            conversationId?: string | null;
            /** @example María Paula Torres */
            contactName: string;
            /** @example +573001234567 */
            contactPhone: string;
            /**
             * @example confirmed
             * @enum {string}
             */
            orderStatus: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
            /**
             * @example paid
             * @enum {string}
             */
            paymentStatus: "pending" | "authorized" | "paid" | "failed" | "expired" | "pay_on_delivery" | "refunded" | "partially_refunded";
            items: {
                /** @example prd_101 */
                id: string;
                /** @example Chaqueta de Cuero Clasica Negra */
                name: string;
                /** @example 1 */
                quantity: number;
                /** @example 19900000 */
                unitPriceCop: number;
                /** @example 19900000 */
                totalPriceCop: number;
            }[];
            /** @example 16722689 */
            subtotalCop: number;
            /** @example 3177311 */
            taxAmountCop: number;
            /** @example 1200000 */
            shippingCostCop: number;
            /** @example 21100000 */
            totalCop: number;
            shippingAddress: {
                /** @example Calle 100 */
                addressLine: string;
                /** @example Bogotá D.C. */
                city: string;
                /** @example Cundinamarca */
                department: string;
                notes?: string | null;
            };
            /**
             * @example hosted_redirect
             * @enum {string}
             */
            paymentMethodKind: "hosted_redirect" | "cash_on_delivery" | "bank_transfer" | "cash_voucher";
            /** @example TCK-998877 */
            trackingNumber?: string | null;
            /** @example Servientrega */
            carrier?: string | null;
            /** @example 2026-10-22T15:00:00Z */
            createdAt: string;
            /** @example 2026-10-22T15:05:00Z */
            paidAt?: string | null;
            /**
             * Format: date-time
             * @description Fecha en que el comprador aceptó los términos y condiciones de compra.
             * @example 2026-10-22T15:00:00Z
             */
            termsAcceptedAt?: string | null;
            /**
             * Format: date-time
             * @description Fecha en que el comprador autorizó el tratamiento de sus datos personales.
             * @example 2026-10-22T15:00:00Z
             */
            dataProcessingAcceptedAt?: string | null;
            /**
             * @description Versión de las políticas aceptada en el checkout.
             * @example 1
             */
            policiesVersion?: number | null;
        };
        /** @description Configuración del bot que edita el panel. `version` y `etag` sostienen el control optimista al guardar. */
        BotConfig: {
            /** @example bot_cfg_01 */
            id: string;
            /**
             * @description Versión de la configuración; se incrementa en cada guardado.
             * @example 3
             */
            version: number;
            /**
             * @description ETag de la versión vigente, por ejemplo `v3`.
             * @example v3
             */
            etag?: string;
            /** @example Asistente de La Juguetería */
            botName: string;
            /**
             * @example cercano
             * @enum {string}
             */
            tone: "formal" | "cercano" | "neutro";
            /** @example es-CO */
            language: string;
            /** @example ¡Hola! Bienvenid@ a nuestra tienda. ¿En qué te podemos asesorar hoy? */
            welcomeMessage: string;
            /**
             * @description Respuesta cuando el bot no entiende y el traspaso automático está desactivado. No se edita en esta pantalla.
             * @example No entendí tu mensaje. ¿Puedes contarme un poco más?
             */
            defaultFallbackMessage: string;
            /** @example true */
            autoHandoffEnabled: boolean;
            /** @example 3 */
            maxUnansweredMessages: number;
            /** @description Horario del bot. Si está desactivado, el bot atiende 24/7. Es independiente del horario del equipo humano (`handoffHours`). */
            businessHours: {
                /** @example true */
                enabled: boolean;
                /** @example America/Bogota */
                timezone: string;
                schedule: {
                    /**
                     * @description 0 = domingo; 6 = sábado.
                     * @example 1
                     */
                    dayOfWeek: number;
                    /** @example 08:00 */
                    startTime: string;
                    /** @example 18:00 */
                    endTime: string;
                }[];
                /** @description Fechas con horario especial o cerrado; tienen prioridad sobre el horario semanal. */
                exceptions: components["schemas"]["ScheduleException"][];
            };
            /** @example Eres el asistente virtual de ventas. Responde con cortesía y sugiere productos del catálogo. */
            promptInstructions: string;
            /** @example Envío gratis por compras superiores a $150.000. */
            shippingPolicy: string;
            /** @example 30 días para cambios y devoluciones. */
            returnPolicy: string;
            /** @example Nuestro horario de atención es de lunes a viernes de 8am a 6pm. */
            outsideHoursMessage: string;
            /**
             * @example [
             *       "humano",
             *       "asesor",
             *       "persona"
             *     ]
             */
            handoffTriggers: string[];
            /** @example Te paso con una persona del equipo. */
            handoffMessage: string;
            /** @description Horario en que hay personas disponibles para recibir el traspaso. Si está desactivado, el equipo se considera disponible 24/7. Fuera de este horario el bot sigue atendiendo y responde `outsideHandoffMessage`; no transfiere la conversación. `channels` permite un horario propio por canal. */
            handoffHours: {
                /** @example true */
                enabled: boolean;
                /** @example America/Bogota */
                timezone: string;
                schedule: {
                    /**
                     * @description 0 = domingo; 6 = sábado.
                     * @example 1
                     */
                    dayOfWeek: number;
                    /** @example 08:00 */
                    startTime: string;
                    /** @example 18:00 */
                    endTime: string;
                }[];
                /** @description Fechas con horario especial o cerrado para el equipo humano. */
                exceptions: components["schemas"]["ScheduleException"][];
                /** @description Horarios propios por canal. Si un canal no tiene una entrada activa, usa el horario general del equipo. El servidor elige la entrada según el canal de la conversación. */
                channels: components["schemas"]["HandoffChannelHours"][];
            };
            /**
             * @description Se envía cuando piden una persona fuera del horario del equipo; la conversación sigue con el bot.
             * @example Nuestro equipo te atiende de lunes a viernes de 8am a 6pm. Mientras tanto, puedo ayudarte con tu compra.
             */
            outsideHandoffMessage: string;
            /**
             * @description Ofrece agendar una devolución de llamada cuando el traspaso queda diferido fuera del horario del equipo. La solicitud se crea con `POST /callbacks`.
             * @example true
             */
            callbackEnabled: boolean;
            quickReplies: {
                /** @example qr_1 */
                id: string;
                /** @example /envio */
                shortcut: string;
                /** @example ¿Cómo va mi pedido? */
                text: string;
            }[];
            whatsappTemplates: {
                /** @example tmpl_1 */
                id: string;
                /** @example confirmacion_pedido */
                name: string;
                /** @example Tu pedido fue confirmado. */
                content: string;
                /** @example UTILITY */
                category: string;
                /**
                 * @description Estado de aprobación que define Meta; el panel solo lo muestra.
                 * @example approved
                 * @enum {string}
                 */
                status: "approved" | "pending" | "rejected";
            }[];
            /**
             * @example [
             *       "política",
             *       "criptomonedas"
             *     ]
             */
            forbiddenTopics: string[];
            /** @example 10 */
            maxDiscountPercentage: number;
            /**
             * Format: date-time
             * @example 2026-10-31T15:00:00Z
             */
            updatedAt: string;
        };
        /** @description Fecha con horario especial o cerrado; tiene prioridad sobre el horario semanal. */
        ScheduleException: {
            /** @example exc_20261224 */
            id: string;
            /**
             * Format: date
             * @example 2026-12-24
             */
            date: string;
            /** @example false */
            closed: boolean;
            /** @example 08:00 */
            startTime?: string | null;
            /** @example 12:00 */
            endTime?: string | null;
            /** @example Víspera de Navidad */
            label?: string | null;
        };
        /** @description Horario propio del equipo humano para un canal; si no está activo, aplica el horario general. */
        HandoffChannelHours: {
            /**
             * @example whatsapp
             * @enum {string}
             */
            channel: "whatsapp" | "instagram" | "messenger" | "webchat";
            /** @example true */
            enabled: boolean;
            /** @example America/Bogota */
            timezone: string;
            schedule: {
                /** @example 1 */
                dayOfWeek: number;
                /** @example 09:00 */
                startTime: string;
                /** @example 17:00 */
                endTime: string;
            }[];
            exceptions: components["schemas"]["ScheduleException"][];
        };
        /**
         * @description Si el bot atiende (`active`) o está en pausa (`paused`).
         * @enum {string}
         */
        BotRunState: "active" | "paused";
        BotStatus: {
            status: components["schemas"]["BotRunState"];
            /** Format: date-time */
            updatedAt: string;
        };
        BotMetrics: {
            /** @enum {string} */
            range: "7d" | "30d" | "90d";
            /**
             * @description Conversaciones en las que el bot respondió.
             * @example 128
             */
            conversationsHandled: number;
            /**
             * @description Conversaciones traspasadas al equipo.
             * @example 21
             */
            handoffs: number;
            /**
             * @description Proporción de conversaciones que el bot resolvió sin traspaso.
             * @example 0.84
             */
            resolutionRate: number;
            /**
             * @description Segundos promedio entre un mensaje del cliente y la respuesta, en el periodo.
             * @example 42
             */
            avgResponseSeconds: number;
        };
        BotSimulationRequest: {
            /** @description Configuración del formulario, aún sin guardar */
            draft: {
                botName: string;
                /** @enum {string} */
                tone: "formal" | "cercano" | "neutro";
                /** @example es-CO */
                language: string;
                welcomeMessage: string;
                shippingPolicy: string;
                returnPolicy: string;
                outsideHoursMessage: string;
                businessHoursEnabled: boolean;
                autoHandoffEnabled: boolean;
                maxUnansweredMessages: number;
                handoffTriggers: string[];
                handoffMessage: string;
                /** @description El equipo humano tiene un horario propio; fuera de él no se transfiere. */
                handoffHoursEnabled: boolean;
                /** @description Respuesta cuando piden una persona fuera del horario del equipo. */
                outsideHandoffMessage: string;
                forbiddenTopics: string[];
                maxDiscountPercentage: number;
            };
            /** @description Conversación de prueba hasta ahora; el último es el del cliente */
            messages: {
                /** @enum {string} */
                author: "customer" | "bot";
                text: string;
            }[];
            /** @description Simula que el cliente escribe fuera del horario de atención */
            outsideHours: boolean;
            /** @description Simula que el cliente pide una persona fuera del horario del equipo humano. */
            outsideHandoffHours: boolean;
        };
        BotSimulationReply: {
            /** @example Claro, la chaqueta de cuero en talla M cuesta $289.900 con IVA incluido. */
            text: string;
            /** @description El bot traspasaría la conversación a una persona */
            handoff: boolean;
            /** @description Se pidió una persona fuera del horario del equipo; no se transfiere y la conversación queda pendiente para que el equipo la retome al abrir. */
            deferredHandoff?: boolean;
            /** @description Datos reales de la tienda que se usaron para responder */
            sources: {
                /** @enum {string} */
                type: "product" | "policy";
                id: string;
                label: string;
            }[];
            requestId?: string;
        };
        CallbackRequestInput: {
            /** @example conv_1001 */
            conversationId: string;
            /**
             * Format: date-time
             * @description Fecha y hora en que el equipo debería contactar al cliente.
             * @example 2026-11-02T10:00:00-05:00
             */
            preferredAt: string;
            /**
             * @description Contexto que deja quien agenda la llamada.
             * @example Prefiere que lo llamen después de las 10.
             */
            notes?: string;
        };
        CallbackRequest: {
            /** @example cb_1001 */
            id: string;
            /** @example conv_1001 */
            conversationId: string;
            /** @example María Paula Torres */
            contactName: string;
            /** @example +573001234567 */
            contactPhone: string;
            /**
             * Format: date-time
             * @example 2026-11-02T10:00:00-05:00
             */
            preferredAt: string;
            /** @example Prefiere que lo llamen después de las 10. */
            notes: string;
            /**
             * @example pending
             * @enum {string}
             */
            status: "pending" | "done" | "cancelled";
            /**
             * Format: date-time
             * @example 2026-10-31T20:15:00Z
             */
            createdAt: string;
        };
        Channel: {
            /** @example chn_wa01 */
            id: string;
            /** @example WhatsApp Business Principal */
            name: string;
            /**
             * @example whatsapp
             * @enum {string}
             */
            type: "whatsapp" | "instagram" | "messenger" | "webchat";
            /**
             * @example connected
             * @enum {string}
             */
            status: "connected" | "needs_attention" | "disconnected";
            /** @example +573009998877 */
            phoneNumber?: string | null;
            /**
             * @description Identificador público de la cuenta (usuario o página) para canales sin teléfono.
             * @example @mi_tienda
             */
            accountLabel?: string | null;
            /** @description Por qué el canal requiere atención; null si no aplica. */
            statusReason?: components["schemas"]["ChannelStatusReason"] | null;
            /** @example 2026-10-22T12:00:00Z */
            lastSyncAt?: string | null;
        };
        /** @enum {string} */
        ChannelStatusReason: "token_expired" | "permission_revoked" | "provider_error";
        /**
         * @description Valores del parámetro error con que el servidor devuelve a /channels tras la autorización.
         * @enum {string}
         */
        ChannelConnectErrorCode: "access_denied" | "provider_unavailable" | "state_mismatch" | "session_expired" | "plan_limit_reached";
        Integration: {
            /** @example int_shp01 */
            id: string;
            /** @example Conector Shopify Tienda Principal */
            name: string;
            /**
             * @example shopify
             * @enum {string}
             */
            provider: "shopify" | "woocommerce" | "custom_webhook";
            /**
             * @example connected
             * @enum {string}
             */
            status: "connected" | "syncing" | "sync_error" | "disconnected";
            /** @description Causa del último fallo de sincronización; null si no hay. */
            lastErrorCode?: components["schemas"]["IntegrationErrorCode"] | null;
            /** @example 2026-10-22T11:45:00Z */
            lastSyncAt?: string | null;
            /**
             * @description Dirección del servidor del negocio; solo para `custom_webhook` (no es un secreto). El secreto de firma nunca se devuelve.
             * @example https://api.mi-negocio.co/hooks/salepilot
             */
            endpointUrl?: string | null;
        };
        /** @enum {string} */
        IntegrationErrorCode: "invalid_credentials" | "rate_limited" | "provider_unavailable";
        /** @description Solo escritura. El secreto se cifra en el servidor y no se devuelve nunca. */
        CustomWebhookUpdate: {
            /**
             * Format: uri
             * @description Dirección `https` pública del servidor del negocio que recibe los eventos.
             * @example https://api.mi-negocio.co/hooks/salepilot
             */
            url: string;
            /** @description Secreto con el que SalePilot firma cada envío (HMAC-SHA256). */
            signingSecret: string;
        };
        CustomWebhookCreate: components["schemas"]["CustomWebhookUpdate"] & {
            /** @example Mi ERP */
            name: string;
        };
        TeamMember: {
            /** @example usr_1002 */
            id: string;
            /** @example Santiago Gómez */
            fullName: string;
            /**
             * Format: email
             * @example santiago.gomez@ejemplo.co
             */
            email: string;
            /**
             * @example agent
             * @enum {string}
             */
            role: "owner" | "admin" | "agent" | "viewer";
            /**
             * @example active
             * @enum {string}
             */
            status: "active" | "disabled";
            /**
             * @example available
             * @enum {string}
             */
            availability: "available" | "busy" | "offline";
            /** @example 2026-09-15T08:00:00Z */
            createdAt: string;
        };
        KpiMetric: {
            /** @example 120 */
            current: number;
            /** @example 100 */
            previous: number;
            /** @example 20 */
            changePercentage: number;
        };
        /**
         * @description Precios en pesos colombianos (COP, sin decimales). El vendedor no es responsable de IVA: el valor del plan es el valor final que se cobra, sin impuestos adicionales. Los define el servidor; el front solo los muestra.
         *     Nunca se exponen costos ni márgenes: solo el valor que se cobra y el valor al que pasa después.
         */
        Plan: {
            /**
             * @example plan_pro
             * @enum {string}
             */
            id: "plan_free" | "plan_pro" | "plan_business";
            /** @example Plan Pro */
            name: string;
            /**
             * @description Valor mensual que se cobra al contratar hoy (precio de lanzamiento durante los primeros `launchMonths` meses).
             * @example 91000
             */
            priceCopMonth: number;
            /**
             * @description Valor del primer año pagado por adelantado = (`launchMonths` × `priceCopMonth` + (12 − `launchMonths`) × `regularPriceCopMonth`) × (1 − `annualDiscountPercent`/100).
             * @example 1201200
             */
            priceCopYear: number;
            /**
             * @description Valor mensual al que pasa el plan después de `launchMonths` meses. Igual a `priceCopMonth` si no hay periodo de lanzamiento.
             * @example 136500
             */
            regularPriceCopMonth: number;
            /**
             * @description Valor anual en la renovación (12 × `regularPriceCopMonth` × (1 − `annualDiscountPercent`/100)).
             * @example 1310400
             */
            regularPriceCopYear: number;
            /**
             * @description Meses, contados desde que el cliente se suscribe, en que rige `priceCopMonth`. 0 si no hay periodo de lanzamiento.
             * @example 3
             */
            launchMonths: number;
            /**
             * @description Descuento por pagar el año por adelantado.
             * @example 20
             */
            annualDiscountPercent: number;
            /**
             * @description Días de prueba gratuita del plan (la prueba es el plan Gratuito con las funciones de Pro y los límites del Gratuito; 0 en los planes de pago).
             * @example 3
             */
            trialDays: number;
            limits: {
                /** @example 5000 */
                messages_month: number;
                /** @example 3 */
                channels: number;
                /** @example 5 */
                seats: number;
                /** @example 2 */
                connectors: number;
                /** @example 500000 */
                ai_tokens: number;
                /**
                 * @description Filas máximas por archivo de importación.
                 * @example 50000
                 */
                import_rows_per_job: number;
            };
            features: {
                [key: string]: boolean;
            };
        };
        Subscription: {
            /**
             * @example pro
             * @enum {string}
             */
            plan: "free" | "pro" | "business";
            /**
             * @example trialing
             * @enum {string}
             */
            status: "trialing" | "active" | "past_due" | "canceled" | "trial_expired" | "free";
            /** @example 2026-10-29T23:59:59Z */
            trialEndsAt?: string | null;
            /** @example 2026-11-22T23:59:59Z */
            currentPeriodEnd?: string | null;
            /** @example false */
            cancelAtPeriodEnd: boolean;
            gracePeriodEndsAt?: string | null;
            /** @example 2027-01-22T23:59:59Z */
            dataRetentionEndsAt?: string | null;
            /**
             * @description Periodo de cobro contratado; null sin plan de pago.
             * @example month
             * @enum {string|null}
             */
            billingInterval?: "month" | "year" | null;
            /**
             * @description Valor que paga hoy en cada periodo (COP); null sin plan de pago.
             * @example 91000
             */
            priceCop?: number | null;
            /**
             * @description Valor al que pasará en `priceChangesAt`; null si no hay un cambio programado.
             * @example 136500
             */
            nextPriceCop?: number | null;
            /**
             * @description Fecha desde la que rige `nextPriceCop`. El cliente debe verla.
             * @example 2027-01-22T23:59:59Z
             */
            priceChangesAt?: string | null;
            /**
             * @description Plan al que pasará al final del periodo (bajada programada); null si no hay cambio.
             * @enum {string|null}
             */
            pendingPlan?: "pro" | "business" | null;
            /** @description Fecha en que rige `pendingPlan`. */
            pendingChangeAt?: string | null;
            /** @example 2026-10-22T12:00:00Z */
            serverTime: string;
        };
        /**
         * @example catalog_products
         * @enum {string}
         */
        TransferEntity: "catalog_products" | "orders" | "contacts";
        ExportJob: {
            /** @example exp_20261029_01 */
            id: string;
            entity: components["schemas"]["TransferEntity"];
            /**
             * @example ready
             * @enum {string}
             */
            status: "queued" | "running" | "ready" | "failed" | "expired";
            /** @example 1280 */
            rowCount?: number | null;
            /** @example 2026-10-29T12:00:00Z */
            createdAt: string;
            /** @description URL firmada de corta vida; null si no está lista o ya se descargó o expiró. */
            downloadUrl?: string | null;
            /** @description Cuándo se borra el archivo (24 horas, o al descargarlo). */
            expiresAt?: string | null;
        };
        ImportJob: {
            /** @example imp_20261029_01 */
            id: string;
            entity: components["schemas"]["TransferEntity"];
            /**
             * @description `ready`: validado sin errores, a la espera de confirmar. `invalid`: hay errores; se corrige el archivo y se sube de nuevo.
             * @example ready
             * @enum {string}
             */
            status: "validating" | "ready" | "invalid" | "applying" | "completed" | "failed";
            /** @example 2026-10-29T12:00:00Z */
            createdAt: string;
            /** @example 120 */
            totalRows: number;
            /** @example 118 */
            validRows: number;
            /** @example 2 */
            invalidRows: number;
            /**
             * @description Filas omitidas sin ser un error (por ejemplo, un contacto que ya existe).
             * @example 0
             */
            skippedRows: number;
            /** @description Filas aplicadas hasta ahora; null antes de confirmar. */
            appliedRows?: number | null;
            /** @description Primeros errores por fila (el reporte completo va en `errorReportUrl`). */
            errors: {
                row: number;
                message: string;
            }[];
            /** @description Primeros avisos por fila (filas omitidas que no impiden confirmar). */
            warnings: {
                row: number;
                message: string;
            }[];
            /** @description URL firmada del CSV con todos los errores; null si no hay. */
            errorReportUrl?: string | null;
        };
        Invoice: {
            /** @example inv_20261022 */
            id: string;
            /** @example 2026-10-22T12:00:00Z */
            issuedAt: string;
            /** @example 91000 */
            amountCop: number;
            /**
             * @example paid
             * @enum {string}
             */
            status: "paid" | "open" | "failed";
            /** @description Comprobante descargable emitido por el servidor; null si aún no existe. */
            documentUrl?: string | null;
        };
        Entitlements: {
            /**
             * @description Fecha en que se reinicia el cupo mensual (`messages_month`, `ai_tokens`); null si no aplica.
             * @example 2026-11-22T00:00:00Z
             */
            usageResetsAt?: string | null;
            /**
             * @example {
             *       "channels.instagram": true,
             *       "bot.simulator": true,
             *       "bot.simulator.ai": true,
             *       "analytics.export": true,
             *       "store.assistant": true
             *     }
             */
            features: {
                [key: string]: boolean;
            };
            /**
             * @example {
             *       "messages_month": 5000,
             *       "channels": 3,
             *       "seats": 5,
             *       "connectors": 2,
             *       "ai_tokens": 500000
             *     }
             */
            limits: {
                [key: string]: number;
            };
            /**
             * @example {
             *       "messages_month": 1250,
             *       "channels": 1,
             *       "seats": 2,
             *       "connectors": 1,
             *       "ai_tokens": 45000
             *     }
             */
            usage: {
                [key: string]: number;
            };
        };
        OnboardingStep: {
            /** @example connect_channel */
            id: string;
            /** @example Conectar primer canal de atención */
            label: string;
            /** @example true */
            completed: boolean;
            /** @example 2026-10-22T10:00:00Z */
            completedAt?: string | null;
        };
        /** @description Solo los valores curados de la apariencia que la IA puede proponer. No incluye textos, imágenes ni políticas. */
        StoreAppearanceStyle: {
            /** @enum {string} */
            templateId: "essential" | "showcase" | "services";
            colors: {
                primary: string;
                accent: string | null;
            };
            /** @enum {string} */
            fontPairId: "system" | "humanist" | "geometric" | "editorial" | "rounded" | "compact";
            /** @enum {string} */
            radius: "none" | "sm" | "md" | "lg";
            /** @enum {string} */
            density: "compact" | "comfortable";
            /** @enum {string} */
            heroVariant: "template" | "compact" | "banner" | "image" | "split";
            sections: {
                /** @enum {string} */
                key: "hero" | "categories" | "featured" | "story" | "how_it_works" | "testimonials" | "partners" | "faq" | "contact" | "policies";
                enabled: boolean;
            }[];
        };
        StoreAppearanceSuggestionRequest: {
            /** @example Quiero un estilo elegante y sobrio para joyería */
            prompt: string;
        };
        StoreAppearanceSuggestion: {
            /** @example sug_01 */
            id: string;
            /** @example Elegante y sobrio */
            title: string;
            description: string;
            style: components["schemas"]["StoreAppearanceStyle"];
        };
        StoreAppearanceSuggestionList: {
            items: components["schemas"]["StoreAppearanceSuggestion"][];
        };
        /**
         * @description Espacios con nombre donde la tienda admite una extensión. No hay espacios en el checkout ni en el pago.
         * @enum {string}
         */
        StoreExtensionSlot: "home_end" | "product_end" | "cart_end";
        StoreExtensionAdmin: {
            /** @example ext_loyalty */
            id: string;
            /** @example Programa de puntos */
            name: string;
            description: string;
            slot: components["schemas"]["StoreExtensionSlot"];
            enabled: boolean;
        };
        StoreExtensionAdminList: {
            items: components["schemas"]["StoreExtensionAdmin"][];
        };
        StoreExtensionUpdate: {
            enabled: boolean;
        };
        StoreExtensionPublic: {
            id: string;
            slot: components["schemas"]["StoreExtensionSlot"];
            /** @description Nombre accesible del iframe. */
            name: string;
            /**
             * Format: uri
             * @example https://apps.ejemplo.co/loyalty/widget
             */
            src: string;
            height: number;
        };
        StoreExtensionPublicList: {
            items: components["schemas"]["StoreExtensionPublic"][];
        };
        StorePurchaseRules: {
            /**
             * @description Desde este subtotal (productos con impuestos, sin envío) el envío es gratis en todas las opciones de entrega.
             *     null = sin envío gratis.
             * @example 150000
             */
            freeShippingFromCop: number | null;
            /**
             * @description Subtotal mínimo para poder comprar. Por debajo, el servidor rechaza crear y completar el checkout con
             *     422 minimum_order_not_met. null = sin mínimo.
             * @example 40000
             */
            minimumOrderCop: number | null;
        };
        StoreConfig: {
            purchaseRules?: components["schemas"]["StorePurchaseRules"];
            appearance: components["schemas"]["StoreAppearance"];
            /** @example Moda & Estilo Colombia */
            businessName: string;
            /** @example COP */
            currency: string;
            policies: components["schemas"]["StorePolicies"];
            /** @example 1 */
            policiesVersion: number;
            /**
             * Format: date-time
             * @example 2026-11-05T15:00:00Z
             */
            policiesUpdatedAt: string | null;
            legalData: {
                /** @example Moda & Estilo Colombia S.A.S. */
                companyName: string;
                /** @example 900.123.456-7 */
                nit: string;
                /** @example Carrera 7 */
                address: string;
                /** @example +576013000000 */
                phone: string;
                /** @example atencion@modaestilo.co */
                supportEmail: string;
                /**
                 * @description Régimen tributario en Colombia (Registro Único Tributario, DIAN)
                 * @example no_responsible_iva
                 * @enum {string}
                 */
                taxRegime?: "no_responsible_iva" | "responsible_iva" | "simple_regime";
            };
            /** @example https://modaestilo.co/pqr */
            pqrChannelUrl: string;
            /** @example https://modaestilo.co/terminos */
            termsUrl: string;
            /** @example https://modaestilo.co/privacidad */
            privacyUrl: string;
            assistant: {
                /** @example true */
                enabled: boolean;
                /**
                 * @description Nombre visible del asesor; si falta, el front usa «Asesor de compras».
                 * @example Sofía
                 */
                displayName?: string | null;
                /**
                 * @description Saludo del asesor; si falta, el front usa el saludo por defecto.
                 * @example Hola, soy Sofía. Te ayudo a elegir el regalo perfecto.
                 */
                welcomeMessage?: string | null;
                /**
                 * @description Avatar del asesor. Si falta, el front usa el logo publicado de la tienda o el icono del asistente.
                 * @example https://cdn.ejemplo.co/tienda/logo.webp
                 */
                avatarUrl?: string | null;
            };
        };
        StoreCategory: {
            /** @example cat_10 */
            id: string;
            /** @example Chaquetas y Chaquetones */
            name: string;
            /** @example chaquetas */
            slug: string;
            /** @example 24 */
            count: number;
            image?: components["schemas"]["StoreCategoryImage"] | null;
            children?: components["schemas"]["StoreCategory"][];
        };
        /** @description Imagen opcional de la categoría; el texto alternativo es obligatorio si hay imagen. */
        StoreCategoryImage: {
            /** @example https://cdn.ejemplo.co/tienda/categorias/bebes.webp */
            url: string;
            /** @example Juguetes para bebés */
            altText: string;
        };
        StoreProductSummary: {
            /**
             * @description El producto es un servicio con la reserva activa; la tarjeta ofrece «Reservar» en lugar de «Agregar». Si no viene, es `false`.
             * @example false
             */
            isBookable?: boolean;
            /** @example prd_101 */
            id: string;
            /** @example Chaqueta de Cuero Clasica */
            name: string;
            /** @example chaqueta-cuero-clasica */
            slug: string;
            /** @example 19900000 */
            priceCop: number;
            /** @example 24900000 */
            previousPriceCop?: number | null;
            /** @example true */
            isAvailable: boolean;
            /** @example https://cdn.ejemplo.co/productos/chaqueta1.jpg */
            imageUrl: string;
        };
        StoreProductDetail: {
            /** @description Reglas de reserva del servicio. `null` o ausente si el producto no se reserva; la disponibilidad se pide aparte (`getServiceAvailability`). */
            booking?: components["schemas"]["StoreBookingInfo"] | null;
            /** @example prd_101 */
            id: string;
            /** @example Chaqueta de Cuero Clasica Negra */
            name: string;
            /** @example chaqueta-cuero-clasica-negra */
            slug: string;
            /** @example <p>Chaqueta en 100% cuero ovino con forro térmico interno.</p> */
            descriptionHtml: string;
            seoTitle: string;
            seoDescription: string;
            /** @example 19900000 */
            priceCop: number;
            /** @example 24900000 */
            previousPriceCop?: number | null;
            taxBreakdown: {
                /** @example 3177311 */
                includedTaxCop: number;
                /** @example 19 */
                taxRatePercentage: number;
            };
            /**
             * @example in_stock
             * @enum {string}
             */
            availabilityStatus: "in_stock" | "low_stock" | "out_of_stock" | "backorder";
            /** @example 2 a 4 días hábiles a nivel nacional */
            estimatedDelivery: string;
            images: {
                url: string;
                altText: string;
            }[];
            variants: {
                id: string;
                sku: string;
                attributes: {
                    [key: string]: string;
                };
                priceCop: number;
                isAvailable: boolean;
            }[];
            relatedProducts: components["schemas"]["StoreProductSummary"][];
        };
        Cart: {
            /** @example cart_8822001 */
            id: string;
            lines: {
                /** @example item_771 */
                itemId: string;
                /** @example prd_101 */
                productId: string;
                variantId?: string | null;
                /** @example Chaqueta de Cuero Clasica */
                productName: string;
                /**
                 * @description Slug de la ficha para enlazar la línea del carrito; si falta se usa `productId`.
                 * @example chaqueta-cuero-clasica
                 */
                productSlug?: string;
                /**
                 * @description Miniatura del producto para el carrito.
                 * @example https://cdn.ejemplo.co/productos/chaqueta.webp
                 */
                imageUrl?: string;
                /** @example 1 */
                quantity: number;
                /** @example 19900000 */
                unitPriceCop: number;
                /** @example 19900000 */
                totalPriceCop: number;
            }[];
            /** @example 16722689 */
            subtotalCop: number;
            /** @example 3177311 */
            taxAmountCop: number;
            /** @example 19900000 */
            totalCop: number;
            warnings: {
                /** @example price_changed */
                code: string;
                /** @example El precio de un producto en tu carrito se actualizó. */
                message: string;
            }[];
        };
        CheckoutDraft: {
            /** @example chk_330011 */
            id: string;
            /** @example cart_8822001 */
            cartId: string;
            /** @example 21100000 */
            totalCop: number;
            /**
             * @example open
             * @enum {string}
             */
            status: "open" | "completed" | "expired";
            contact?: {
                fullName?: string;
                email?: string;
                phone?: string;
            };
            shippingAddress?: {
                addressLine?: string;
                city?: string;
                department?: string;
                notes?: string;
            };
            deliveryOptionId?: string | null;
            paymentMethodKind?: string | null;
            /** @description El comprador aceptó los términos y condiciones de compra; obligatorio para completar. */
            acceptTerms?: boolean;
            /** @description El comprador autorizó el tratamiento de sus datos personales; obligatorio para completar. */
            acceptDataProcessing?: boolean;
            /** @description Versión de las políticas que el comprador tenía delante al aceptar. */
            policiesVersion?: number;
        };
        AssistantStreamBlock: components["schemas"]["AssistantTextBlock"] | components["schemas"]["AssistantProductRefsBlock"] | components["schemas"]["AssistantComparisonBlock"] | components["schemas"]["AssistantVariantPromptBlock"] | components["schemas"]["AssistantQuickRepliesBlock"] | components["schemas"]["AssistantCartSummaryRequestBlock"] | components["schemas"]["AssistantHandoffNoticeBlock"];
        AssistantTextBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantTextBlock";
            /** @example Claro que sí, tenemos estas opciones disponibles en tu talla: */
            text: string;
        };
        /** @description Referencias de producto con solo IDs (el front hidrata precio, imagen y disponibilidad desde el catálogo real) */
        AssistantProductRefsBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantProductRefsBlock";
            /**
             * @example [
             *       "prd_101",
             *       "prd_102"
             *     ]
             */
            productIds: string[];
        };
        AssistantComparisonBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantComparisonBlock";
            /**
             * @example [
             *       "prd_101",
             *       "prd_102"
             *     ]
             */
            productIds: string[];
            /**
             * @example [
             *       "material",
             *       "garantía",
             *       "precio"
             *     ]
             */
            attributeKeys: string[];
        };
        AssistantVariantPromptBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantVariantPromptBlock";
            /** @example prd_101 */
            productId: string;
            /** @example Por favor selecciona la talla y color para continuar */
            promptText: string;
        };
        AssistantQuickRepliesBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantQuickRepliesBlock";
            /**
             * @example [
             *       "Ver catálogo",
             *       "Hablar con asesor",
             *       "Consultar estado de pedido"
             *     ]
             */
            options: string[];
        };
        AssistantCartSummaryRequestBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantCartSummaryRequestBlock";
            /** @example cart_8822001 */
            cartId: string;
        };
        AssistantHandoffNoticeBlock: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type: "AssistantHandoffNoticeBlock";
            /** @example Te estamos comunicando con un asesor humano. */
            reason: string;
        };
    };
    responses: {
        /** @description La tienda no está publicada (borrador o suspendida) y no se puede visitar. Se oculta todo su contenido público; la superficie pública muestra «Esta tienda no está disponible». */
        StoreUnavailableError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "store_unavailable",
                 *       "message": "Esta tienda aún no está disponible.",
                 *       "requestId": "req_store_unavailable"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Código incorrecto o vencido. El mensaje es idéntico en ambos casos. */
        AuthCodeInvalidError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_CODE_INVALID",
                 *       "message": "El código no es válido o venció. Solicita uno nuevo e inténtalo otra vez.",
                 *       "requestId": "req_auth_code_invalid"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Límite de solicitudes alcanzado. Retry-After indica segundos hasta poder reintentar. */
        AuthRateLimitedError: {
            headers: {
                /** @description Segundos antes de que se permita un nuevo intento. */
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_RATE_LIMITED",
                 *       "message": "Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.",
                 *       "requestId": "req_auth_rate_limited"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description El captcha no pudo validarse. */
        CaptchaFailedError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "CAPTCHA_FAILED",
                 *       "message": "No fue posible validar la solicitud. Inténtalo otra vez.",
                 *       "requestId": "req_captcha_failed"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description La cookie de registro venció o ya fue utilizada. */
        AuthSignupSessionExpiredError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_SIGNUP_SESSION_EXPIRED",
                 *       "message": "La sesión de registro venció. Vuelve a verificar tu correo.",
                 *       "requestId": "req_signup_session_expired"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description El proveedor de autenticación no pudo completar la operación. */
        AuthProviderError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_PROVIDER_ERROR",
                 *       "message": "No fue posible completar el acceso con el proveedor. Inténtalo otra vez.",
                 *       "requestId": "req_auth_provider_error"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description No se puede eliminar el último método de acceso disponible. */
        AuthLastMethodError: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_LAST_METHOD",
                 *       "message": "Agrega otro método de acceso antes de quitar este.",
                 *       "requestId": "req_auth_last_method"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description El presupuesto disponible para enviar códigos se agotó temporalmente. */
        AuthCodeUnavailableError: {
            headers: {
                /** @description Segundos antes de volver a intentar; propuesta inicial de 30 segundos. */
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "AUTH_CODE_UNAVAILABLE",
                 *       "message": "Por ahora no podemos enviar códigos. Usa contraseña o Google para continuar.",
                 *       "requestId": "req_auth_code_unavailable"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Solicitud incorrecta o malformada */
        "400Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "bad_request",
                 *       "message": "Parámetros de la solicitud no válidos.",
                 *       "requestId": "req_err_400_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description No autenticado o token expirado */
        "401Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "unauthenticated",
                 *       "message": "Sesión no válida o token expirado. Por favor inicia sesión nuevamente.",
                 *       "requestId": "req_err_401_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Pago requerido o límite de plan alcanzado */
        "402Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Acción no permitida para el rol actual */
        "403Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "forbidden",
                 *       "message": "No tienes permisos suficientes para realizar esta acción.",
                 *       "requestId": "req_err_403_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Recurso no encontrado */
        "404Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "not_found",
                 *       "message": "El recurso solicitado no existe o fue eliminado.",
                 *       "requestId": "req_err_404_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Conflicto de estado o regla de negocio */
        "409Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Error de validación de formulario */
        "422Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "validation_failed",
                 *       "message": "Verifique los campos ingresados en el formulario.",
                 *       "details": {
                 *         "field": "email",
                 *         "error": "Correo electrónico inválido"
                 *       },
                 *       "requestId": "req_err_422_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Demasiadas solicitudes (Límite de tasa) */
        "429Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "rate_limit_exceeded",
                 *       "message": "Has realizado demasiadas solicitudes. Intenta de nuevo en unos minutos.",
                 *       "requestId": "req_err_429_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
        /** @description Error interno del servidor */
        "500Error": {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "code": "internal_server_error",
                 *       "message": "Ocurrió un error inesperado. Si el problema persiste contacte a soporte.",
                 *       "requestId": "req_err_500_abc"
                 *     }
                 */
                "application/json": components["schemas"]["ApiError"];
            };
        };
    };
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    authLogin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * Format: email
                     * @example invitado@ejemplo.co
                     */
                    email: string;
                    /**
                     * Format: password
                     * @example ClaveSegura123!
                     */
                    password: string;
                };
            };
        };
        responses: {
            /** @description Sesión iniciada correctamente (Access Token en respuesta, Refresh Token en cookie HttpOnly) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... */
                        accessToken: string;
                        user: components["schemas"]["User"];
                    };
                };
            };
            /** @description Credenciales inválidas; el mismo error se usa para correo inexistente y contraseña incorrecta. */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "code": "unauthenticated",
                     *       "message": "No fue posible iniciar sesión con esos datos.",
                     *       "requestId": "req_auth_401_example"
                     *     }
                     */
                    "application/json": components["schemas"]["ApiError"];
                };
            };
            422: components["responses"]["422Error"];
        };
    };
    authRequestOtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "email": "invitado@ejemplo.co",
                 *       "purpose": "login",
                 *       "captchaToken": "captcha_token_abc123"
                 *     }
                 */
                "application/json": {
                    /**
                     * Format: email
                     * @example invitado@ejemplo.co
                     */
                    email: string;
                    /**
                     * @example login
                     * @constant
                     */
                    purpose: "login";
                    /** @example captcha_token_abc123 */
                    captchaToken: string;
                };
            };
        };
        responses: {
            /** @description Respuesta neutral; no indica si existe una cuenta. */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "message": "Si el correo puede recibir un código, lo enviaremos."
                     *     }
                     */
                    "application/json": components["schemas"]["NeutralAuthResponse"];
                };
            };
            400: components["responses"]["CaptchaFailedError"];
            422: components["responses"]["422Error"];
            429: components["responses"]["AuthRateLimitedError"];
            503: components["responses"]["AuthCodeUnavailableError"];
        };
    };
    authVerifyOtp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "email": "invitado@ejemplo.co",
                 *       "code": "123456",
                 *       "purpose": "login"
                 *     }
                 */
                "application/json": {
                    /**
                     * Format: email
                     * @example invitado@ejemplo.co
                     */
                    email: string;
                    /** @example 123456 */
                    code: string;
                    /**
                     * @example login
                     * @constant
                     */
                    purpose: "login";
                };
            };
        };
        responses: {
            /** @description Sesión iniciada (access token en el cuerpo y refresh en cookie HttpOnly). */
            200: {
                headers: {
                    /** @description Cookie __Secure-refresh (HttpOnly, Secure, SameSite=Lax, Path=/api/v1/auth, sin Domain). */
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "accessToken": "<access-token>",
                     *       "user": {
                     *         "id": "usr_1001",
                     *         "email": "invitado@ejemplo.co",
                     *         "fullName": "Invitado",
                     *         "role": "owner",
                     *         "tenantId": "ten_8811",
                     *         "companyName": "Modas Medellín"
                     *       }
                     *     }
                     */
                    "application/json": components["schemas"]["AuthSession"];
                };
            };
            400: components["responses"]["AuthCodeInvalidError"];
            422: components["responses"]["422Error"];
            429: components["responses"]["AuthRateLimitedError"];
        };
    };
    authSignup: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "email": "invitado@ejemplo.co",
                 *       "captchaToken": "captcha_token_abc123"
                 *     }
                 */
                "application/json": components["schemas"]["SignupRequest"];
            };
        };
        responses: {
            /** @description Respuesta neutral; no indica si existe una cuenta. */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "message": "Si el correo puede recibir un código, lo enviaremos."
                     *     }
                     */
                    "application/json": components["schemas"]["NeutralAuthResponse"];
                };
            };
            400: components["responses"]["CaptchaFailedError"];
            422: components["responses"]["422Error"];
            429: components["responses"]["AuthRateLimitedError"];
            503: components["responses"]["AuthCodeUnavailableError"];
        };
    };
    authVerifySignupCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "email": "invitado@ejemplo.co",
                 *       "code": "123456"
                 *     }
                 */
                "application/json": {
                    /**
                     * Format: email
                     * @example invitado@ejemplo.co
                     */
                    email: string;
                    /** @example 123456 */
                    code: string;
                };
            };
        };
        responses: {
            /** @description Código válido; emite cookie HttpOnly de registro, corta y de un solo uso. */
            204: {
                headers: {
                    /** @description Cookie de registro de 15 minutos. El prefijo __Host- requiere Secure, Path=/ y ausencia de Domain. */
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: components["responses"]["AuthCodeInvalidError"];
            422: components["responses"]["422Error"];
            429: components["responses"]["AuthRateLimitedError"];
        };
    };
    authCompleteSignup: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "fullName": "Invitado",
                 *       "businessName": "Modas Medellín",
                 *       "acceptTerms": true,
                 *       "password": "ClaveSegura123!"
                 *     }
                 */
                "application/json": {
                    /** @example Invitado */
                    fullName: string;
                    /** @example Modas Medellín */
                    businessName: string;
                    /**
                     * @description Consentimiento explícito; la API registra la versión aceptada y su fecha.
                     * @example true
                     * @constant
                     */
                    acceptTerms: true;
                    /**
                     * Format: password
                     * @description Opcional; puede configurarse luego desde Métodos de acceso.
                     * @example ClaveSegura123!
                     */
                    password?: string;
                };
            };
        };
        responses: {
            /** @description Registro completado y sesión iniciada. */
            201: {
                headers: {
                    /** @description Cookie refresh HttpOnly para la sesión creada. */
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "accessToken": "<access-token>",
                     *       "user": {
                     *         "id": "usr_1001",
                     *         "email": "invitado@ejemplo.co",
                     *         "fullName": "Invitado",
                     *         "role": "owner",
                     *         "tenantId": "ten_8811",
                     *         "companyName": "Modas Medellín"
                     *       }
                     *     }
                     */
                    "application/json": components["schemas"]["AuthSession"];
                };
            };
            401: components["responses"]["AuthSignupSessionExpiredError"];
            422: components["responses"]["422Error"];
        };
    };
    authGoogleStart: {
        parameters: {
            query: {
                /** @example login */
                intent: "login" | "signup";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Redirección a Google; no incluye tokens de SalePilot. */
            302: {
                headers: {
                    Location?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            502: components["responses"]["AuthProviderError"];
        };
    };
    authGoogleCallback: {
        parameters: {
            query?: {
                /** @description Código OAuth de Google, validado únicamente por la API. */
                code?: string;
                /** @description State aleatorio, opaco, de corta duración y un solo uso, vinculado a la intención y al retorno permitido. La API valida state antes de aceptar el callback. */
                state?: string;
                /** @description Error devuelto por el proveedor. */
                error?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Redirige al front con el catálogo cerrado: ok/login, ok/welcome, ok/identity_linked, new/google_signup_required, error/oauth_failed o error/rate_limited. Nunca agrega tokens, correos, IDs ni mensajes del proveedor a la URL. */
            302: {
                headers: {
                    Location?: string;
                    /** @description En login existente establece cookie refresh HttpOnly; para link conserva la sesión activa. Para identidad Google nueva emite __Host-signup_session de 15 minutos, HttpOnly, Secure, SameSite=Lax, Path=/ y sin Domain; la creación de la cuenta requiere luego aceptación de términos en /auth/signup/complete. El front obtiene el access token tras login por /auth/refresh. */
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            502: components["responses"]["AuthProviderError"];
        };
    };
    authForgotPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "email": "carlos.mendoza@ejemplo.co",
                 *       "captchaToken": "captcha_token_abc123"
                 *     }
                 */
                "application/json": {
                    /**
                     * Format: email
                     * @example carlos.mendoza@ejemplo.co
                     */
                    email: string;
                    /** @example captcha_token_abc123 */
                    captchaToken: string;
                };
            };
        };
        responses: {
            /** @description Respuesta neutral; no indica si existe una cuenta. */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "message": "Si el correo puede recibir instrucciones, las enviaremos."
                     *     }
                     */
                    "application/json": components["schemas"]["NeutralAuthResponse"];
                };
            };
            400: components["responses"]["CaptchaFailedError"];
            429: components["responses"]["AuthRateLimitedError"];
            503: components["responses"]["AuthCodeUnavailableError"];
        };
    };
    authResetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example rtok_1234567890 */
                    token: string;
                    /**
                     * Format: password
                     * @example NuevaClave2026!
                     */
                    newPassword: string;
                } | {
                    /**
                     * Format: email
                     * @example carlos.mendoza@ejemplo.co
                     */
                    email: string;
                    /** @example 123456 */
                    code: string;
                    /**
                     * Format: password
                     * @example NuevaClave2026!
                     */
                    newPassword: string;
                };
            };
        };
        responses: {
            /** @description Contraseña restablecida */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Contraseña actualizada correctamente. */
                        message: string;
                    };
                };
            };
            400: components["responses"]["AuthCodeInvalidError"];
            422: components["responses"]["422Error"];
        };
    };
    authRefresh: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Token de acceso renovado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... */
                        accessToken: string;
                        /**
                         * @description Segundos de vigencia del access token desde que se emite.
                         * @example 900
                         */
                        expiresIn: number;
                    };
                };
            };
            401: components["responses"]["401Error"];
        };
    };
    authLogout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Sesión cerrada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Sesión cerrada correctamente. */
                        message: string;
                    };
                };
            };
        };
    };
    authMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Perfil actual con pertenencias, métodos de acceso y estado de onboarding. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "id": "usr_1001",
                     *       "email": "invitado@ejemplo.co",
                     *       "fullName": "Invitado",
                     *       "role": "owner",
                     *       "tenantId": "ten_8811",
                     *       "companyName": "Modas Medellín",
                     *       "memberships": [
                     *         {
                     *           "tenantId": "ten_8811",
                     *           "name": "Modas Medellín",
                     *           "role": "owner"
                     *         }
                     *       ],
                     *       "activeTenantId": "ten_8811",
                     *       "methods": {
                     *         "password": true,
                     *         "google": false,
                     *         "identities": []
                     *       },
                     *       "onboarding": {
                     *         "status": "in_progress"
                     *       }
                     *     }
                     */
                    "application/json": components["schemas"]["AuthProfile"];
                };
            };
            401: components["responses"]["401Error"];
        };
    };
    authSwitchTenant: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "tenantId": "ten_8811"
                 *     }
                 */
                "application/json": {
                    /** @example ten_8811 */
                    tenantId: string;
                };
            };
        };
        responses: {
            /** @description Nuevo access token para el negocio activo. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "accessToken": "<access-token>",
                     *       "activeTenantId": "ten_8811"
                     *     }
                     */
                    "application/json": {
                        /** @example <access-token> */
                        accessToken: string;
                        /**
                         * @description Segundos de vigencia del access token desde que se emite.
                         * @example 900
                         */
                        expiresIn: number;
                        /** @example ten_8811 */
                        activeTenantId: string;
                    };
                };
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
        };
    };
    authSetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: password */
                    newPassword: string;
                    /** Format: password */
                    currentPassword: string;
                } | {
                    /** Format: password */
                    newPassword: string;
                    /** @example 123456 */
                    reauthCode: string;
                };
            };
        };
        responses: {
            /** @description Contraseña establecida o actualizada. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: components["responses"]["AuthCodeInvalidError"];
            401: components["responses"]["401Error"];
            422: components["responses"]["422Error"];
        };
    };
    authGoogleLink: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "returnTo": "/acceso/metodos"
                 *     }
                 */
                "application/json": {
                    /**
                     * @example /acceso/metodos
                     * @enum {string}
                     */
                    returnTo: "/acceso/metodos";
                };
            };
        };
        responses: {
            /** @description URL de autorización para navegar al proveedor; no es un token de SalePilot. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    /**
                     * @example {
                     *       "authorizationUrl": "https://accounts.google.com/o/oauth2/v2/auth?client_id=example"
                     *     }
                     */
                    "application/json": {
                        /**
                         * Format: uri
                         * @example https://accounts.google.com/o/oauth2/v2/auth?client_id=example
                         */
                        authorizationUrl: string;
                    };
                };
            };
            401: components["responses"]["401Error"];
            502: components["responses"]["AuthProviderError"];
        };
    };
    authDeleteIdentity: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Identidad desvinculada. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["AuthLastMethodError"];
        };
    };
    listConversations: {
        parameters: {
            query?: {
                status?: "bot_active" | "waiting_agent" | "agent_active" | "closed";
                /** @description Identificador del asesor asignado o "unassigned" para conversaciones sin asignación. */
                assignee?: string;
                /** @description Orden por fecha del último mensaje. */
                sort?: "newest" | "oldest";
                /** @description Si es true, devuelve conversaciones cuyo último mensaje entrante requiere respuesta. */
                unreplied?: boolean;
                /** @description Busca por nombre o teléfono del contacto. No busca por número de pedido; para llegar a la conversación de un pedido se usa `Order.conversationId`. */
                q?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de conversaciones */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Conversation"][];
                        /** @example cur_xyz789 */
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    getConversation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle de la conversación */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
                };
            };
            404: components["responses"]["404Error"];
        };
    };
    listMessages: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Mensajes de la conversación */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Message"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createMessage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example Hola, con gusto te ayudo a gestionar el envío a Cali. */
                    text: string;
                    mediaUrl?: string | null;
                };
            };
        };
        responses: {
            /** @description Mensaje creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Message"];
                };
            };
            402: components["responses"]["402Error"];
        };
    };
    takeConversation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Conversación asignada al usuario actual */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
                };
            };
            /** @description La conversación ya está tomada por otro asesor */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    updateConversationAssignment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example usr_1002 */
                    assigneeId: string | null;
                };
            };
        };
        responses: {
            /** @description Conversación con la asignación actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
                };
            };
            404: components["responses"]["404Error"];
            /** @description El integrante no está activo o la conversación ya no puede asignarse */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    releaseConversation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Conversación liberada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
                };
            };
        };
    };
    closeConversation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Conversación cerrada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Conversation"];
                };
            };
        };
    };
    updateOrderStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    orderStatus: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
                    /**
                     * @description Estado que la persona vio al abrir el pedido; si ya cambió, el servidor responde 409 order_conflict.
                     * @enum {string}
                     */
                    fromStatus: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
                    cancelReason?: string | null;
                    trackingNumber?: string | null;
                    carrier?: string | null;
                };
            };
        };
        responses: {
            /** @description Pedido actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Order"];
                };
            };
            403: components["responses"]["403Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    listContacts: {
        parameters: {
            query?: {
                q?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de contactos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Contact"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createContact: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    fullName: string;
                    /** @example +573001234567 */
                    phone: string;
                    /** Format: email */
                    email?: string | null;
                    /** @enum {string} */
                    channel?: "whatsapp" | "instagram" | "messenger" | "webchat";
                };
            };
        };
        responses: {
            /** @description Contacto creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    getContact: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle del contacto */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            404: components["responses"]["404Error"];
        };
    };
    updateContact: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    tags?: string[];
                    notes?: string | null;
                };
            };
        };
        responses: {
            /** @description Contacto actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    eraseContactData: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Datos suprimidos */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    listOrders: {
        parameters: {
            query?: {
                status?: "pending_confirmation" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled" | "returned";
                paymentStatus?: "pending" | "authorized" | "paid" | "failed" | "expired" | "pay_on_delivery" | "refunded" | "partially_refunded";
                /** @description Solo los pedidos de ese contacto. Es la forma exacta de listar los pedidos de una persona; `q` por nombre puede mezclar homónimos. */
                contactId?: string;
                q?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de pedidos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Order"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    getOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle del pedido */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Order"];
                };
            };
            404: components["responses"]["404Error"];
        };
    };
    getBotConfig: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configuración actual del bot */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotConfig"];
                };
            };
        };
    };
    updateBotConfig: {
        parameters: {
            query?: never;
            header?: {
                /** @description Versión vigente que se está reemplazando. Sin cabecera el servidor aplica el cambio sin control optimista. */
                "If-Match"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BotConfig"];
            };
        };
        responses: {
            /** @description Configuración actualizada */
            200: {
                headers: {
                    /** @description Versión nueva de la configuración, entre comillas (`"v4"`). */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotConfig"];
                };
            };
            403: components["responses"]["403Error"];
            409: components["responses"]["409Error"];
        };
    };
    getBotStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado vigente */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotStatus"];
                };
            };
        };
    };
    updateBotStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    status: components["schemas"]["BotRunState"];
                };
            };
        };
        responses: {
            /** @description Estado actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotStatus"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    getBotMetrics: {
        parameters: {
            query?: {
                range?: "7d" | "30d" | "90d";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Métricas del bot */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotMetrics"];
                };
            };
        };
    };
    simulateBotReply: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BotSimulationRequest"];
            };
        };
        responses: {
            /** @description Respuesta de prueba del bot */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BotSimulationReply"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            /** @description Demasiadas pruebas seguidas */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    requestCallback: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CallbackRequestInput"];
            };
        };
        responses: {
            /** @description Solicitud de devolución de llamada creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CallbackRequest"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    getStoreSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configuración actual de la tienda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    updateStoreSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreSettingsUpdate"];
            };
        };
        responses: {
            /** @description Configuración guardada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    uploadStoreRut: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description Archivo recibido */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreRutFile"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    publishStore: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Tienda publicada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            /** @description La tienda no cumple los requisitos (code store_not_ready, details.missing con las claves pendientes) */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    unpublishStore: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Tienda en borrador */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    listStoreAppearanceImages: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Imágenes de la tienda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreMediaLibrary"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    uploadStoreAppearanceImage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** @enum {string} */
                    kind: "logo" | "hero" | "story" | "partner";
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description Imagen recibida */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreAppearanceUpload"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    updateStoreAppearance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreAppearanceUpdate"];
            };
        };
        responses: {
            /** @description Borrador guardado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    publishStoreAppearance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Apariencia publicada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    listStoreAppearanceVersions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Versiones publicadas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreAppearanceVersionList"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    restoreStoreAppearanceVersion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                versionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreAppearanceRestore"];
            };
        };
        responses: {
            /** @description Borrador restaurado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    listStorePolicyVersions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Versiones publicadas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePolicyVersionList"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    restoreStorePolicyVersion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                versionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StorePolicyRestore"];
            };
        };
        responses: {
            /** @description Políticas restauradas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreSettings"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    getStorePayments: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado actual de los pagos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePaymentSettings"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    saveWompiCredentials: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WompiCredentialsInput"];
            };
        };
        responses: {
            /** @description Credenciales guardadas y verificadas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePaymentProvider"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    createMercadoPagoConnectSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Sesión creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * Format: uri
                         * @example https://auth.mercadopago.com.co/authorization?client_id=1
                         */
                        authorizationUrl: string;
                    };
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    disconnectPaymentProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: components["schemas"]["PaymentProviderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Pasarela desconectada; devuelve el estado de los pagos */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePaymentSettings"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    verifyPaymentProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: components["schemas"]["PaymentProviderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Resultado de la verificación (`status` connected o invalid_credentials) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePaymentProvider"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    suggestStoreAppearance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreAppearanceSuggestionRequest"];
            };
        };
        responses: {
            /** @description Propuestas de estilo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreAppearanceSuggestionList"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    listStoreExtensions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Extensiones instaladas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreExtensionAdminList"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    updateStoreExtension: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                extensionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreExtensionUpdate"];
            };
        };
        responses: {
            /** @description Extensión actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreExtensionAdmin"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    getStorePurchaseRules: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Reglas vigentes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePurchaseRules"];
                };
            };
            403: components["responses"]["403Error"];
        };
    };
    updateStorePurchaseRules: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StorePurchaseRules"];
            };
        };
        responses: {
            /** @description Reglas guardadas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePurchaseRules"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    updateManualPayments: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreManualPayments"];
            };
        };
        responses: {
            /** @description Métodos manuales guardados */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorePaymentSettings"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    getBookingSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configuración vigente de la agenda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingSettings"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    updateBookingSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingSettingsUpdate"];
            };
        };
        responses: {
            /** @description Configuración guardada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingSettings"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    listBookableServices: {
        parameters: {
            query?: {
                /** @description Solo los servicios con la reserva activada (`true`) o desactivada (`false`). */
                isEnabled?: boolean;
                q?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de servicios reservables */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["BookableService"][];
                        nextCursor: string | null;
                    };
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    updateBookableService: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                productId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookableServiceUpdate"];
            };
        };
        responses: {
            /** @description Configuración guardada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookableService"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    listBookings: {
        parameters: {
            query?: {
                /** @description Uno o varios estados. */
                status?: components["schemas"]["BookingStatus"][];
                from?: string;
                to?: string;
                productId?: string;
                professionalId?: string;
                /** @description Solo las reservas de ese contacto (forma exacta; `q` por nombre puede mezclar homónimos). */
                contactId?: string;
                /** @description Número de reserva o nombre y teléfono del contacto. */
                q?: string;
                sort?: "startsAt_asc" | "startsAt_desc" | "createdAt_desc";
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de reservas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Booking"][];
                        nextCursor: string | null;
                    };
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    createBooking: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingCreate"];
            };
        };
        responses: {
            /** @description Reserva creada (o la ya creada con la misma clave de idempotencia) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Booking"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    getBookingAvailability: {
        parameters: {
            query: {
                productId: string;
                from: string;
                to: string;
                participants?: number;
                professionalId?: string;
                includeFull?: boolean;
                /** @description Reserva que se está reprogramando; su horario actual no cuenta como ocupado. */
                excludeBookingId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Horarios en orden cronológico */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreAvailability"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    listBookingProfessionals: {
        parameters: {
            query?: {
                isActive?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Profesionales del negocio */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["BookingProfessional"][];
                    };
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    createBookingProfessional: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingProfessionalUpdate"];
            };
        };
        responses: {
            /** @description Profesional creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingProfessional"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    updateBookingProfessional: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingProfessionalUpdate"];
            };
        };
        responses: {
            /** @description Profesional guardado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingProfessional"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    cancelBookingSeries: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seriesId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example bk_7001 */
                    fromBookingId: string;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description Ocurrencias canceladas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Booking"][];
                    };
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    listWaitlistEntries: {
        parameters: {
            query?: {
                status?: components["schemas"]["WaitlistStatus"][];
                productId?: string;
                from?: string;
                to?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de personas en espera */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["WaitlistEntry"][];
                        nextCursor: string | null;
                    };
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    updateWaitlistEntryStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    status: "cancelled";
                };
            };
        };
        responses: {
            /** @description Entrada actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WaitlistEntry"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    getBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle de la reserva */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Booking"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    updateBookingStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingStatusUpdate"];
            };
        };
        responses: {
            /** @description Reserva actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Booking"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    rescheduleBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingReschedule"];
            };
        };
        responses: {
            /** @description Reserva reprogramada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Booking"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    listChannels: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de canales */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Channel"][];
                        nextCursor: string | null;
                    };
                };
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
        };
    };
    createChannelConnectSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    type: "whatsapp" | "instagram" | "messenger" | "webchat";
                    /** @example WhatsApp Ventas */
                    name: string;
                    /**
                     * @description Canal existente cuya autorización se renueva.
                     * @example chn_wa01
                     */
                    reconnectChannelId?: string;
                };
            };
        };
        responses: {
            /** @description Sesión creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * Format: uri
                         * @example https://www.facebook.com/dialog/oauth?client_id=1
                         */
                        authorizationUrl: string;
                    };
                };
            };
            401: components["responses"]["401Error"];
            /** @description El plan no permite más canales (code plan_limit_reached) o no incluye este tipo de canal (code feature_not_in_plan). */
            402: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    deleteChannel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Canal eliminado */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
        };
    };
    updateChannel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    status?: "connected" | "needs_attention" | "disconnected";
                };
            };
        };
        responses: {
            /** @description Canal actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Channel"];
                };
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    listIntegrations: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Lista paginada de integraciones */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Integration"][];
                        nextCursor: string | null;
                    };
                };
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
        };
    };
    createIntegrationConnectSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    provider: "shopify" | "woocommerce" | "custom_webhook";
                    /** @example Tienda Shopify */
                    name: string;
                };
            };
        };
        responses: {
            /** @description Sesión creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * Format: uri
                         * @example https://example.myshopify.com/admin/oauth/authorize?client_id=1
                         */
                        authorizationUrl: string;
                    };
                };
            };
            401: components["responses"]["401Error"];
            /** @description El plan no permite más integraciones (code plan_limit_reached) */
            402: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    createCustomWebhookIntegration: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CustomWebhookCreate"];
            };
        };
        responses: {
            /** @description Integración creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Integration"];
                };
            };
            401: components["responses"]["401Error"];
            /** @description El plan no permite más integraciones (plan_limit_reached) o no incluye el webhook propio (feature_not_in_plan) */
            402: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    updateCustomWebhookIntegration: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CustomWebhookUpdate"];
            };
        };
        responses: {
            /** @description Webhook actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Integration"];
                };
            };
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    updateIntegration: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    status?: "connected" | "syncing" | "sync_error" | "disconnected";
                };
            };
        };
        responses: {
            /** @description Integración actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Integration"];
                };
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    listTeamMembers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Integrantes del equipo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["TeamMember"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    listTeamInvitations: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Invitaciones */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["TeamInvitation"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createTeamInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * Format: email
                     * @example agente.santiago@ejemplo.co
                     */
                    email: string;
                    /**
                     * @example agent
                     * @enum {string}
                     */
                    role: "admin" | "agent" | "viewer";
                };
            };
        };
        responses: {
            /** @description Invitación creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example inv_9001 */
                        invitationId: string;
                        email: string;
                        role: string;
                        createdAt: string;
                    };
                };
            };
        };
    };
    revokeTeamInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Invitación revocada */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["404Error"];
        };
    };
    resendTeamInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Invitación reenviada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TeamInvitation"];
                };
            };
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    deleteTeamMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Integrante eliminado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Miembro eliminado del equipo. */
                        message: string;
                    };
                };
            };
        };
    };
    updateTeamMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    role?: "admin" | "agent" | "viewer";
                    /** @enum {string} */
                    status?: "active" | "disabled";
                    /** @enum {string} */
                    availability?: "available" | "busy" | "offline";
                };
            };
        };
        responses: {
            /** @description Integrante actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TeamMember"];
                };
            };
        };
    };
    getMetricsSummary: {
        parameters: {
            query?: {
                range?: "7d" | "30d" | "90d";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Métricas del dashboard */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        kpis: {
                            totalConversations: components["schemas"]["KpiMetric"];
                            closedSales: components["schemas"]["KpiMetric"];
                            totalRevenueCop: components["schemas"]["KpiMetric"];
                            avgResponseTimeSeconds: components["schemas"]["KpiMetric"];
                        };
                        dailySeries: {
                            /** @example 2026-10-21 */
                            date: string;
                            /** @example 45 */
                            conversations: number;
                            /** @example 12 */
                            sales: number;
                            /** @example 238000000 */
                            revenueCop: number;
                        }[];
                    };
                };
            };
        };
    };
    listBillingPlans: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Catálogo de planes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Plan"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    getSubscriptionState: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado de suscripción */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Subscription"];
                };
            };
        };
    };
    getEntitlements: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Entitlements del tenant */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Entitlements"];
                };
            };
        };
    };
    getBillingUsage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Consumo diario */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            /** @example 2026-10-21 */
                            date: string;
                            /** @example messages_month */
                            metric: string;
                            /** @example 350 */
                            count: number;
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createBillingCheckoutSession: {
        parameters: {
            query?: never;
            header: {
                /** @description Misma clave para el mismo intento de pago; el servidor devuelve la sesión ya creada en vez de crear otra. */
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example plan_pro */
                    planId: string;
                    /**
                     * @description Periodo de cobro. `year` aplica el descuento anual del plan.
                     * @default month
                     * @enum {string}
                     */
                    interval?: "month" | "year";
                };
            };
        };
        responses: {
            /** @description Sesión de checkout creada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example https://pasarela.ejemplo.co/checkout/chk_session_12345 */
                        url: string;
                    };
                };
            };
        };
    };
    createBillingPortalSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description URL del portal */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example https://pasarela.ejemplo.co/portal/usr_session_9988 */
                        url: string;
                    };
                };
            };
        };
    };
    cancelSubscription: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cancelación programada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example La suscripción se cancelará al finalizar el periodo actual. */
                        message: string;
                        /** @example true */
                        cancelAtPeriodEnd: boolean;
                    };
                };
            };
        };
    };
    reactivateSubscription: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Suscripción reactivada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Suscripción reactivada. */
                        message: string;
                        /** @example false */
                        cancelAtPeriodEnd: boolean;
                    };
                };
            };
        };
    };
    changeSubscriptionPlan: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @example plan_business
                     * @enum {string}
                     */
                    planId: "plan_pro" | "plan_business";
                };
            };
        };
        responses: {
            /** @description Cambio aplicado o programado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @example period_end
                         * @enum {string}
                         */
                        mode: "immediate" | "period_end";
                        /** @example 2026-11-22T23:59:59Z */
                        effectiveAt: string;
                    };
                };
            };
            /** @description El plan de destino no admite el uso actual (código `plan_limit_reached`). */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listBillingInvoices: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cobros, del más reciente al más antiguo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["Invoice"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    listExportJobs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Exportaciones recientes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["ExportJob"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createExportJob: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    entity: components["schemas"]["TransferEntity"];
                    filters?: {
                        [key: string]: string;
                    };
                };
            };
        };
        responses: {
            /** @description Trabajo creado */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJob"];
                };
            };
            402: components["responses"]["402Error"];
            403: components["responses"]["403Error"];
        };
    };
    getExportJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado del trabajo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJob"];
                };
            };
            /** @description No existe o ya se borró */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listImportJobs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Importaciones recientes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["ImportJob"][];
                        nextCursor: string | null;
                    };
                };
            };
        };
    };
    createImportJob: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    entity: components["schemas"]["TransferEntity"];
                    /** Format: binary */
                    file: string;
                    /** @description Obligatoria y verdadera para `contacts`. La persona declara que el negocio tiene la autorización de las personas cuyos datos importa. */
                    authorizationConfirmed?: boolean;
                };
            };
        };
        responses: {
            /** @description Validación en curso */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportJob"];
                };
            };
            402: components["responses"]["402Error"];
            /** @description Archivo o entidad no válidos, o falta la autorización (código `authorization_required`). */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getImportJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado del trabajo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportJob"];
                };
            };
            /** @description No existe */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    confirmImportJob: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Aplicación en curso */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportJob"];
                };
            };
            /** @description El trabajo no está listo para confirmarse o ya se aplicó */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    updateOnboardingProfile: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                /**
                 * @example {
                 *       "sells": "ropa",
                 *       "alreadySelling": true,
                 *       "country": "CO",
                 *       "currency": "COP"
                 *     }
                 */
                "application/json": {
                    /**
                     * @description Descripción opcional de lo que vende el negocio; no se define taxonomía cerrada en esta versión.
                     * @example ropa
                     */
                    sells?: string;
                    /** @example true */
                    alreadySelling?: boolean;
                    /**
                     * @description País disponible en v1. Código ISO 3166-1 alpha-2.
                     * @default CO
                     * @example CO
                     * @enum {string}
                     */
                    country?: "CO";
                    /**
                     * @description Única moneda disponible en v1. Código ISO 4217.
                     * @default COP
                     * @example COP
                     * @enum {string}
                     */
                    currency?: "COP";
                };
            };
        };
        responses: {
            /** @description Perfil de onboarding guardado. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["401Error"];
            403: components["responses"]["403Error"];
            422: components["responses"]["422Error"];
        };
    };
    getOnboardingProgress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Pasos de activación */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        steps: components["schemas"]["OnboardingStep"][];
                    };
                };
            };
        };
    };
    updateOnboardingStep: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    completed: boolean;
                };
            };
        };
        responses: {
            /** @description Paso de activación actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OnboardingStep"];
                };
            };
        };
    };
    getStoreConfig: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configuración de la tienda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreConfig"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    listStoreCategories: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Categorías de la tienda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["StoreCategory"][];
                        nextCursor: string | null;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    listCatalogProducts: {
        parameters: {
            query?: {
                q?: string;
                status?: components["schemas"]["CatalogProductStatus"];
                categoryId?: string;
                collectionId?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Productos del catálogo para administración */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["CatalogProduct"][];
                        nextCursor: string | null;
                        total: number;
                    };
                };
            };
        };
    };
    createCatalogProduct: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CatalogProductInput"];
            };
        };
        responses: {
            /** @description Producto creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogProduct"];
                };
            };
            409: components["responses"]["409Error"];
        };
    };
    getCatalogTaxonomy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Categorías y colecciones del catálogo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        categories: components["schemas"]["CatalogCategory"][];
                        collections: components["schemas"]["CatalogCollection"][];
                    };
                };
            };
        };
    };
    getCatalogProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Producto del catálogo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogProduct"];
                };
            };
            404: components["responses"]["404Error"];
        };
    };
    deleteCatalogProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Producto eliminado */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["404Error"];
        };
    };
    updateCatalogProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CatalogProductInput"];
            };
        };
        responses: {
            /** @description Producto actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogProduct"];
                };
            };
            404: components["responses"]["404Error"];
            409: components["responses"]["409Error"];
        };
    };
    bulkUpdateCatalogProducts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    productIds: string[];
                    /** @enum {string} */
                    action: "activate" | "draft" | "archive";
                };
            };
        };
        responses: {
            /** @description Productos actualizados */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        updatedCount: number;
                    };
                };
            };
        };
    };
    adjustCatalogInventory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    variantId: string;
                    /** @description Unidades que se suman o restan al inventario disponible. */
                    delta: number;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description Inventario ajustado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogProduct"];
                };
            };
            404: components["responses"]["404Error"];
            422: components["responses"]["422Error"];
        };
    };
    listStoreProducts: {
        parameters: {
            query?: {
                q?: string;
                category?: string;
                sort?: "price_asc" | "price_desc" | "newest" | "popular";
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Resultados del catálogo con facets */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["StoreProductSummary"][];
                        nextCursor: string | null;
                        facets: {
                            name: string;
                            key: string;
                            options: {
                                value: string;
                                label: string;
                                count: number;
                            }[];
                        }[];
                        priceRange: {
                            minCop: number;
                            maxCop: number;
                        };
                        /**
                         * @description Texto de búsqueda corregido, solo cuando q no tuvo resultados y existe una escritura cercana con resultados (p. ej. «tractr» → «tractor»). La superficie pública lo ofrece como enlace; el servidor no reemplaza la búsqueda por su cuenta.
                         * @example tractor
                         */
                        didYouMean?: string | null;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getStoreProductBySlug: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Ficha completa del producto */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreProductDetail"];
                };
            };
            /** @description El producto no existe (code not_found) o la tienda no está publicada (code store_unavailable). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getStoreProductById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Ficha completa del producto */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreProductDetail"];
                };
            };
            /** @description El producto no existe (code not_found) o la tienda no está publicada (code store_unavailable). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getStoreSearchSuggestions: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Sugerencias de búsqueda */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        products: {
                            id: string;
                            name: string;
                            slug: string;
                            priceCop: number;
                            imageUrl: string;
                        }[];
                        categories: {
                            id: string;
                            name: string;
                            slug: string;
                        }[];
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    createCart: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Carrito creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cart"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getCart: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Carrito actual */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cart"];
                };
            };
            /** @description El carrito no existe (code not_found) o la tienda no está publicada (code store_unavailable). */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    addCartItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example prd_101 */
                    productId: string;
                    /** @example var_202 */
                    variantId?: string | null;
                    /** @example 1 */
                    quantity: number;
                };
            };
        };
        responses: {
            /** @description Item agregado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cart"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            /** @description El producto tiene más de una variante y no se indicó variantId (code variant_required). El listado lleva a la ficha para elegirla. */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    removeCartItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                itemId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Item eliminado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cart"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    updateCartItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                itemId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example 2 */
                    quantity: number;
                };
            };
        };
        responses: {
            /** @description Cantidad actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Cart"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    listPublicStoreExtensions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Extensiones activas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreExtensionPublicList"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    createCheckoutDraft: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example cart_8822001 */
                    cartId: string;
                };
            };
        };
        responses: {
            /** @description Borrador de checkout creado */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutDraft"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    updateCheckoutDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    contact?: {
                        /** @example María Paula Torres */
                        fullName?: string;
                        /**
                         * Format: email
                         * @example maria.torres@ejemplo.co
                         */
                        email?: string;
                        /** @example +573001234567 */
                        phone?: string;
                    };
                    shippingAddress?: {
                        /** @example Calle 100 */
                        addressLine?: string;
                        /** @example Bogotá D.C. */
                        city?: string;
                        /** @example Cundinamarca */
                        department?: string;
                        /** @example Dejar en portería */
                        notes?: string;
                    };
                    /** @example del_standard */
                    deliveryOptionId?: string;
                    /**
                     * @example hosted_redirect
                     * @enum {string}
                     */
                    paymentMethodKind?: "hosted_redirect" | "cash_on_delivery" | "bank_transfer" | "cash_voucher";
                    /** @description El comprador aceptó los términos y condiciones de compra. */
                    acceptTerms?: boolean;
                    /** @description El comprador autorizó el tratamiento de sus datos personales. */
                    acceptDataProcessing?: boolean;
                    /** @description Versión de las políticas que el comprador tenía delante al aceptar. */
                    policiesVersion?: number;
                };
            };
        };
        responses: {
            /** @description Checkout actualizado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutDraft"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getCheckoutDeliveryOptions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Opciones de envío */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            /** @example del_standard */
                            id: string;
                            /** @example Envío Nacional Transportadora */
                            name: string;
                            /** @example 1200000 */
                            costCop: number;
                            /** @example 2 a 4 días hábiles */
                            estimatedDays: string;
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getCheckoutPaymentMethods: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Métodos de pago */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            /** @example pay_pasarela */
                            id: string;
                            /** @example Tarjeta de Crédito / PSE / Nequi */
                            name: string;
                            /**
                             * @example hosted_redirect
                             * @enum {string}
                             */
                            kind: "hosted_redirect" | "cash_on_delivery" | "bank_transfer" | "cash_voucher";
                            instructions?: string | null;
                        }[];
                        nextCursor: string | null;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    completeCheckout: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Pedido creado o retornado si ya estaba completado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        order: components["schemas"]["Order"];
                        /** @example https://pasarela.ejemplo.co/pay/ord_9001 */
                        paymentUrl?: string | null;
                        paymentInstructions?: string | null;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            /** @description Conflicto de inventario, precio cambiado o cobertura no disponible */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    createOrderAccessSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example oat_12345abcde */
                    orderAccessToken: string;
                };
            };
        };
        responses: {
            /** @description Sesión concedida */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Sesión de consulta de pedido autorizada. */
                        message: string;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getStoreOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle público del pedido */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Order"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getServiceAvailability: {
        parameters: {
            query: {
                from: string;
                to: string;
                /** @description Personas que asistirán; solo se devuelven los horarios con cupo para todas. */
                participants?: number;
                /** @description Solo los horarios de ese profesional. Sin él, los horarios de cualquiera. */
                professionalId?: string;
                /** @description Incluye también los horarios llenos (con `remainingCapacity: 0`) para ofrecer la lista de espera. */
                includeFull?: boolean;
            };
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Horarios con cupo, en orden cronológico */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreAvailability"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            422: components["responses"]["422Error"];
        };
    };
    createStoreBooking: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreBookingCreate"];
            };
        };
        responses: {
            /** @description Reserva ya creada con esa clave de idempotencia */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBookingCreated"];
                };
            };
            /** @description Reserva creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBookingCreated"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            /** @description Horario ya no disponible (`slot_unavailable`) o sin cupo para todas las personas (`not_enough_capacity`) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
            422: components["responses"]["422Error"];
        };
    };
    createBookingAccessSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example bat_12345abcde */
                    bookingAccessToken: string;
                };
            };
        };
        responses: {
            /** @description Sesión concedida */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Sesión de consulta de reserva autorizada. */
                        message: string;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getStoreBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detalle público de la reserva */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBooking"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    cancelStoreBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    reason?: string | null;
                    /**
                     * @description En una serie recurrente, `single` cancela solo esta ocurrencia y `this_and_future` esta y las siguientes. Se ignora en reservas sueltas.
                     * @default single
                     * @enum {string}
                     */
                    scope?: "single" | "this_and_future";
                };
            };
        };
        responses: {
            /** @description Reserva cancelada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBooking"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
            409: components["responses"]["409Error"];
        };
    };
    getServiceBookingQuote: {
        parameters: {
            query?: {
                participants?: number;
            };
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cotización vigente */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreQuote"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            422: components["responses"]["422Error"];
        };
    };
    rescheduleStoreBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingReschedule"];
            };
        };
        responses: {
            /** @description Reserva reprogramada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBooking"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    joinServiceWaitlist: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StoreWaitlistJoin"];
            };
        };
        responses: {
            /** @description Entrada ya creada con esa clave de idempotencia */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreWaitlistJoined"];
                };
            };
            /** @description Entrada creada */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreWaitlistJoined"];
                };
            };
            404: components["responses"]["StoreUnavailableError"];
            409: components["responses"]["409Error"];
            422: components["responses"]["422Error"];
        };
    };
    createWaitlistAccessSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example wat_12345abcde */
                    waitlistAccessToken: string;
                };
            };
        };
        responses: {
            /** @description Sesión concedida */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example Sesión de consulta de la lista de espera autorizada. */
                        message: string;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    getStoreWaitlistEntry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Estado de la entrada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreWaitlistEntry"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    acceptWaitlistOffer: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Reserva ya creada con esa clave de idempotencia */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBookingCreated"];
                };
            };
            /** @description Reserva creada desde la oferta */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreBookingCreated"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
            409: components["responses"]["409Error"];
        };
    };
    cancelStoreWaitlistEntry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Entrada cancelada; si estaba ofrecida, el cupo pasa a la siguiente persona */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreWaitlistEntry"];
                };
            };
            401: components["responses"]["401Error"];
            404: components["responses"]["StoreUnavailableError"];
            409: components["responses"]["409Error"];
        };
    };
    sendAssistantMessage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example conv_store_901 */
                    conversationId?: string | null;
                    /** @example ¿Tienes chaquetas de cuero en talla M? */
                    text: string;
                    context?: {
                        productId?: string | null;
                        cartId?: string | null;
                    };
                };
            };
        };
        responses: {
            /** @description Transmisión de bloques tipados por Server-Sent Events (SSE) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": string;
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    requestAssistantHandoff: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example conv_store_901 */
                    conversationId: string;
                    /** @example Quisiera negociar un pedido por volumen */
                    reason?: string | null;
                };
            };
        };
        responses: {
            /** @description Traspaso registrado */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @example waiting_agent */
                        status: string;
                    };
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    listenAssistantEvents: {
        parameters: {
            query: {
                conversationToken: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Flujo de eventos del asistente */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": string;
                };
            };
            404: components["responses"]["StoreUnavailableError"];
        };
    };
    listenPanelEvents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /**
             * @description Eventos en tiempo real (message.created, conversation.updated, handoff.requested, order.created,
             *     order.status_changed, booking.created, booking.updated, waitlist.updated, payment.confirmed,
             *     subscription.updated).
             *
             *     `waitlist.updated` lleva en `data` un JSON con el esquema `PanelWaitlistEvent`. Cuando la entrada tiene
             *     `conversationId`, el servidor además crea un mensaje `type: waitlist_event` en esa conversación y emite
             *     `message.created` para él.
             *
             *     `booking.created` y `booking.updated` llevan en `data` un JSON con el esquema `PanelBookingEvent`. Cuando la
             *     reserva tiene `conversationId`, el servidor además crea un mensaje `type: booking_event` en esa conversación y
             *     emite `message.created` para él, igual que con los pedidos.
             *
             *     `order.created` y `order.status_changed` llevan en `data` un JSON con el esquema `PanelOrderEvent`. Cuando el
             *     pedido tiene `conversationId`, el servidor además crea un mensaje `type: order_event` en esa conversación y
             *     emite `message.created` para él; así el chat se actualiza con el mismo mecanismo de siempre.
             */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": string;
                };
            };
        };
    };
}
