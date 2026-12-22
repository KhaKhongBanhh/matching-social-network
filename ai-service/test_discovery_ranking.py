import os,sys,json,types,unittest,io,urllib.error,ast
from unittest.mock import patch
from pathlib import Path

import importlib.util
spec = importlib.util.spec_from_file_location("ranking_under_test", Path(__file__).with_name("rag_engine.py"))
module = importlib.util.module_from_spec(spec)
with patch.dict(sys.modules, {
    "bio_embedding_engine": types.SimpleNamespace(BioEmbeddingEngine=object),
    "neo4j_graph": types.SimpleNamespace(Neo4jGraphClient=object),
}):
    spec.loader.exec_module(module)
HybridGraphRagEngine = module.HybridGraphRagEngine
def success():
 return io.BytesIO(json.dumps({'candidates':[{'content':{'parts':[{'thought':True,'text':'hidden'},{'text':json.dumps({'summary':'OK','icebreakers':['a','b']})}]}}]}).encode())
def error(n):return urllib.error.HTTPError('test',n,'test',{},None)
class Tests(unittest.TestCase):
 def setUp(self):
  self.enterContext(patch.dict(os.environ))
  os.environ.update(GEMINI_API_KEY='test',GEMINI_MODEL='gemini-2.5-flash')
  self.engine=HybridGraphRagEngine(None,None)
 def ask(self):return self.engine._call_gemini_json('test','test')
 def test_retired(self):
  with patch('urllib.request.urlopen',return_value=success()) as call:
   self.assertEqual(self.ask()['summary'],'OK')
   self.assertNotIn('2.5',call.call_args.args[0].full_url)
 def test_failover(self):
  for n in (404,503):
   self.setUp()
   with patch('urllib.request.urlopen',side_effect=[error(n),success(),success()]) as calls:
    self.assertTrue(self.ask());self.assertTrue(self.ask())
    urls=[a.args[0].full_url for a in calls.call_args_list]
    self.assertNotEqual(urls[0],urls[1]);self.assertEqual(urls[1],urls[2])
 def test_quota(self):
  with patch('urllib.request.urlopen',side_effect=error(429)) as call:
   self.assertIsNone(self.ask());self.assertEqual(call.call_count,1)
 def test_offline(self):
  with patch('urllib.request.urlopen',side_effect=[TimeoutError(),io.BytesIO(b'{}')]):
   self.assertIsNone(self.ask())
 def test_score(self):
  engine=HybridGraphRagEngine(types.SimpleNamespace(similarity=lambda a,b:0.65),types.SimpleNamespace(get_pair_context=lambda *a:{}))
  fn=next(f for f in ast.parse(Path(__file__).with_name('main.py').read_text(encoding='utf8')).body if getattr(f,'name',None)=='discovery_scores')
  fn.decorator_list=[]
  ns={'DiscoveryBatch':object,'rag_engine':engine}
  exec(compile(ast.Module(body=[fn],type_ignores=[]),'main.py','exec'),ns)
  data={'viewer_bio':'a','candidate_bio':'b','shared_interests':['football'],'viewer_goal':'a','candidate_goal':'a','viewer_city':'b','candidate_city':'b'}
  req=types.SimpleNamespace(pairs=[types.SimpleNamespace(viewer_id='v',candidate_id='c',model_dump=lambda **kw:data)])
  with patch('urllib.request.urlopen',side_effect=AssertionError('Unexpected Gemini call')):
   self.assertEqual(ns['discovery_scores'](req),{'c':64})
  os.environ['GEMINI_API_KEY']=''
  self.assertEqual(engine.generate_pair_insight('v','c',data)['scores']['hybrid_score'],64)
if __name__=='__main__':unittest.main()
