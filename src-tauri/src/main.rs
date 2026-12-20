#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    prisma_lib::apply_early_env_overrides();
    prisma_lib::run()
}
