workspace "Tennis Reservation System" "C4 container diagram for the tennis booking application." {
    model {
        member = person "Tennis Club Member" "Books and manages tennis court reservations."

        tennisSystem = softwareSystem "Tennis Reservation System" "Web application for court reservations."

        webApp = tennisSystem.container "Web Application" "Angular 21 + TypeScript + Tailwind CSS" "Provides login, profile, and reservation flow UI."
        auth = tennisSystem.container "Authentication Service" "Supabase Auth" "Handles sign-in, sessions, and JWT issuance."
        api = tennisSystem.container "Data API" "Supabase PostgREST" "Exposes data access with Row Level Security policies."
        db = tennisSystem.container "Database" "PostgreSQL" "Stores clubs, members, courts, reservations, reservation_partners, and system_config."

        member -> webApp "Uses" "HTTPS"
        webApp -> auth "Sign in/out, session management" "HTTPS (supabase-js)"
        webApp -> api "Reads/writes reservation domain data" "HTTPS (supabase-js)"
        auth -> db "Stores users and auth metadata" "SQL"
        api -> db "Reads/writes application data" "SQL"
        auth -> api "JWT used to authorize API requests" "JWT"
    }

    views {
        container tennisSystem "container-diagram" {
            include *
            autolayout lr
        }

        theme default
    }
}
