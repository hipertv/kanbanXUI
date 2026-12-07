/*
 * Gestor XUI - Quick Trial API.
 * Initial availability endpoint.
 * Remote creation remains disabled.
 */

routerAdd(
    "POST",
    "/backend/v1/xui/quick-trial",
    (e) => {

        e.response.header().set(
            "Cache-Control",
            "no-store"
        )

        const administratorId = "u4xy37nvq6o4gpz"

        if (!e.auth) {

            return e.json(401, {
                success: false,
                code: "AUTHENTICATION_REQUIRED"
            })

        }

        if (
            e.auth.collection().name !== "users" ||
            e.auth.id !== administratorId
        ) {

            return e.json(403, {
                success: false,
                code: "ACCESS_DENIED"
            })

        }

        const body = new DynamicModel({

            action: "",

            planId: "",

            requestKey: ""

        })

        try {

            e.bindBody(body)

        } catch (_) {

            return e.json(400, {
                success: false,
                code: "INVALID_REQUEST"
            })

        }

        if (
            body.action !== "availability" &&
            body.action !== "create"
        ) {

            return e.json(400, {
                success: false,
                code: "INVALID_ACTION"
            })

        }

        if (
            typeof body.planId !== "string" ||
            !/^[A-Za-z0-9_-]{1,64}$/.test(
                body.planId
            )
        ) {

            return e.json(400, {
                success: false,
                code: "INVALID_PLAN_ID"
            })

        }

        let plan
        let panel
        let config

        try {

            plan = $app.findRecordById(
                "xui_plans",
                body.planId
            )

            if (
                plan.getString("owner") !==
                    e.auth.id ||
                plan.getString("status") !==
                    "active" ||
                !plan.getBool("is_test") ||
                !plan.getBool("show_quick_test")
            ) {

                return e.json(403, {
                    success: false,
                    code: "TRIAL_PLAN_NOT_ALLOWED"
                })

            }

            panel = $app.findRecordById(
                "xui_panels",
                plan.getString("panel")
            )

            config = $app.findFirstRecordByData(
                "xui_panel_configuration",
                "panel",
                panel.id
            )

            if (
                config.getString("visibility") !==
                    "active"
            ) {

                return e.json(409, {
                    success: false,
                    code: "XUI_PANEL_UNAVAILABLE"
                })

            }

        } catch (_) {

            return e.json(404, {
                success: false,
                code: "TRIAL_PLAN_UNAVAILABLE"
            })

        }

        if (body.action === "availability") {

            return e.json(200, {

                success: true,

                code: "XUI_QUICK_TRIAL_AVAILABLE",

                planId: plan.id,

                panelId: panel.id,

                planName:
                    plan.getString("name"),

                panelName:
                    panel.getString("name"),

                connections:
                    plan.getInt("connections"),

                durationValue:
                    plan.getInt("duration_value"),

                durationUnit:
                    plan.getString("duration_unit"),

                adultContent:
                    plan.getBool("adult_content"),

                engineInstalled: true,

                creationEnabled: false,

                creationVerified: false,

                reason:
                    "CAT146_AUTHORIZATION_REQUIRED"

            })

        }

        if (
            typeof body.requestKey !== "string" ||
            !/^[A-Za-z0-9_-]{16,64}$/.test(
                body.requestKey
            )
        ) {

            return e.json(400, {
                success: false,
                code: "INVALID_REQUEST_KEY"
            })

        }

        return e.json(409, {

            success: false,

            code: "CAT146_AUTHORIZATION_REQUIRED",

            creationEnabled: false,

            retryCreation: false

        })

    },

    $apis.bodyLimit(8192),

    $apis.requireAuth("users")
)
