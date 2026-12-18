"""Negative controls for probe_partial_build's review-frozen header exclusion.

The probe excludes the <header> element when comparing synthetic re-renders of
review-pinned (family, locale) pages against committed bytes, because the
synthetic world strips the scoped/annaya-hero grants that freeze those headers.
These controls prove the exclusion stays narrow:

1. A body change on a pinned page still fails the probe (only the header is
   excluded from comparison, never the body).
2. A header-only difference on an UNPINNED page still fails the probe (full
   comparison keeps applying outside the pinned set).

Each control wraps only the synthetic builder's returned outputs in a child
process. The production leg reads the unchanged Git-backed builder and checks
committed-byte equality before the synthetic builder is even loaded.
"""
import importlib.util,runpy,subprocess,sys,tempfile,unittest,shutil
from pathlib import Path
from unittest.mock import patch

REPO=Path(__file__).resolve().parents[2]


def run_probe_with_mutation(file, old, new):
    root=Path.cwd()
    module_from_spec=importlib.util.module_from_spec

    def load_builder(spec):
        module=module_from_spec(spec)
        if spec.name!='partial_fixture_builder':
            return module
        exec_module=spec.loader.exec_module

        def load_and_wrap(builder):
            exec_module(builder)
            outputs=builder.outputs

            def mutated_outputs(fixture_root, *args, **kwargs):
                assert Path(fixture_root).resolve()!=root
                assert not (Path(fixture_root)/'.git').exists()
                result=outputs(fixture_root, *args, **kwargs)
                target=Path(fixture_root)/file
                assert result[target].count(old)==1, (file, old)
                result[target]=result[target].replace(old,new,1)
                print('NEGATIVE CONTROL mutated synthetic output: '+file,flush=True)
                return result

            builder.outputs=mutated_outputs

        spec.loader.exec_module=load_and_wrap
        return module

    with patch.object(importlib.util,'module_from_spec',side_effect=load_builder):
        runpy.run_path(str(root/'scripts/qa/probe_partial_build.py'),run_name='__main__')


class ProbePartialBuildNegativeControls(unittest.TestCase):
    def run_mutated_probe(self,expect_file,old,new):
        tmp=tempfile.mkdtemp(prefix='probe-neg-')
        work=Path(tmp)/'tree'
        try:
            subprocess.run(['git','worktree','add','--detach',str(work),'HEAD'],cwd=REPO,check=True,capture_output=True,text=True)
            # timeout raised 900 -> 1800 on 2026-11-20: the probe's wall time grew with the site
            # (measured 1137s for a full run after ~50 new pages); 900s predates that growth (#766).
            run=subprocess.run([sys.executable,'-c',
                                'import sys; from runpy import run_path; '
                                'run_path(sys.argv[1])["run_probe_with_mutation"](*sys.argv[2:])',
                                __file__,expect_file,old,new],cwd=work,capture_output=True,text=True,timeout=1800)
            output=run.stdout+run.stderr
            production='PRODUCTION LEG real validators + committed-byte equality'
            mutated='NEGATIVE CONTROL mutated synthetic output: '+expect_file
            self.assertIn(production,run.stdout,output[-2000:])
            self.assertIn(mutated,run.stdout,output[-2000:])
            self.assertLess(run.stdout.index(production),run.stdout.index(mutated))
            self.assertNotEqual(run.returncode,0,'probe accepted a mutated synthetic render:\n'+run.stdout[-2000:])
            self.assertIn('Unexpected synthetic production diff: '+expect_file,run.stdout+run.stderr,
                          'failure did not come from the synthetic comparison for '+expect_file+':\n'+(run.stdout+run.stderr)[-2000:])
        finally:
            subprocess.run(['git','worktree','remove','--force',str(work)],cwd=REPO,capture_output=True)
            shutil.rmtree(tmp,ignore_errors=True)

    def test_pinned_page_body_change_still_fails(self):
        self.run_mutated_probe('de/our-lady-of-lebanon-harissa.html','</main>','X</main>')

    def test_unpinned_page_header_difference_still_fails(self):
        self.run_mutated_probe('de/allerheiligen.html','<header','<header data-probe-control="1"')

if __name__=='__main__':
    unittest.main()
