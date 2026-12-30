//! The clinic name, address and phone that this PC prints. Never synced (R6).

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use super::*;
    use crate::{
        auth::service::tests::{Fake, Folder, PASSWORD, start},
        db::count_pending,
    };

    fn pc() -> (Folder, Arc<Fake>, ClinicCore) {
        let (folder, server) = (Folder::new(), Fake::new());
        let core = start(&folder, &server);
        core.begin_setup("vasna", PASSWORD, &|_| {}).unwrap();
        core.finish_setup().unwrap();
        (folder, server, core)
    }

    fn header(name: &str, address: &str, phone: &str) -> ClinicHeader {
        ClinicHeader {
            name: name.into(),
            address: address.into(),
            phone: phone.into(),
        }
    }

    #[test]
    fn a_save_trims_and_is_there_after_a_restart() {
        let (folder, server, core) = pc();
        assert_eq!(core.clinic_header().unwrap(), header("", "", ""));
        let typed = header(
            "  <b>Asha</b> Clinic ",
            "\n 12 Station Road\r\nવડોદરા \n",
            " +91 98765 ",
        );
        let stored = header("<b>Asha</b> Clinic", "12 Station Road\r\nવડોદરા", "+91 98765");
        assert_eq!(core.save_clinic_header(&typed).unwrap(), stored);
        assert_eq!(core.clinic_header().unwrap(), stored);
        drop(core);
        let core = start(&folder, &server);
        core.login_with_password(PASSWORD).unwrap();
        assert_eq!(core.clinic_header().unwrap(), stored);
    }

    #[test]
    fn a_cleared_field_stays_cleared() {
        let (_folder, _server, core) = pc();
        core.save_clinic_header(&header("Asha Clinic", "Station Road", "98765"))
            .unwrap();
        let cleared = header("Asha Clinic", "", "");
        core.save_clinic_header(&header("Asha Clinic", "  ", ""))
            .unwrap();
        assert_eq!(core.clinic_header().unwrap(), cleared);
        core.save_clinic_header(&header("", "", "")).unwrap();
        assert_eq!(core.clinic_header().unwrap(), header("", "", ""));
    }

    #[test]
    fn the_limits_are_in_utf16_units_and_a_refused_save_changes_nothing() {
        let (_folder, _server, core) = pc();
        let a = |n| "a".repeat(n);
        let full = header(&a(200), &a(1000), &a(64));
        // Outer spaces do not count.
        let spaced = header(&format!(" {} ", a(200)), &a(1000), &a(64));
        assert_eq!(core.save_clinic_header(&spaced).unwrap(), full);
        // Two units each.
        let clefs = header(&"𝄞".repeat(100), "", "");
        core.save_clinic_header(&clefs).unwrap();
        for long in [
            header(&a(201), "b", "c"),
            header("b", &a(1001), "c"),
            header("b", "c", &a(65)),
            header(&"𝄞".repeat(101), "b", "c"),
        ] {
            assert!(core.save_clinic_header(&long).is_err());
            assert_eq!(core.clinic_header().unwrap(), clefs);
        }
    }

    #[test]
    fn the_three_are_stored_together_or_not_at_all() {
        let (_folder, _server, core) = pc();
        let old = header("Old", "Old road", "1");
        core.save_clinic_header(&old).unwrap();
        core.db()
            .execute_batch(
                "CREATE TRIGGER cut BEFORE INSERT ON clinic_settings WHEN NEW.key = 'address' \
                 BEGIN SELECT RAISE(ABORT, 'cut'); END",
            )
            .unwrap();
        assert!(
            core.save_clinic_header(&header("New", "New road", "2"))
                .is_err()
        );
        assert_eq!(core.clinic_header().unwrap(), old);
    }

    #[test]
    fn nothing_waits_to_be_sent_and_a_locked_app_does_nothing() {
        let (folder, server, core) = pc();
        let pending = count_pending(&core.db()).unwrap();
        core.save_clinic_header(&header("Asha Clinic", "", ""))
            .unwrap();
        assert_eq!(count_pending(&core.db()).unwrap(), pending);
        assert_eq!(pending, 0);
        drop(core);
        let locked = start(&folder, &server);
        assert!(locked.clinic_header().is_err());
        assert!(locked.save_clinic_header(&header("x", "", "")).is_err());
        locked.login_with_password(PASSWORD).unwrap();
        assert_eq!(locked.clinic_header().unwrap().name, "Asha Clinic");
    }
}
