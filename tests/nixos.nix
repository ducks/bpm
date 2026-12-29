{ pkgs, bpm }:
pkgs.testers.runNixOSTest {
  name = "bpm-offline";
  nodes.machine = { ... }: {
    environment.systemPackages = [ bpm ];
    virtualisation.memorySize = 768;
  };
  testScript = ''
    machine.start()
    machine.succeed("cd /tmp && bpm --version | grep 20261228")
    machine.succeed("bpm diff --from ${../fixtures/A} --to ${../fixtures/C} | grep 'grant .Fs  app -> report -> helper'")
    machine.succeed("cd /tmp && bpm survey run --source ${../fixtures/C} --output survey && bpm survey explain survey helper | grep -F .Fs")
  '';
}
