import sys, json
from tableauhyperapi import HyperProcess, Telemetry, Connection
with HyperProcess(Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU) as hp:
  with Connection(hp.endpoint, sys.argv[1]) as c:
    cols=['id','title','artist_title','artist_display','date_start','date_end','date_display','place_of_origin','artwork_type_title','classification_title','department_title','medium_display','style_title','is_public_domain','is_on_view','gallery_title','image_id','color.h','color.s','color.l','color.percentage','color.population','colorfulness']
    q='SELECT '+','.join('"%s"'%x for x in cols)+' FROM "Extract"."Extract"'
    rows=[list(r) for r in c.execute_list_query(q)]
json.dump({'cols':cols,'rows':rows},open(sys.argv[2],'w'),default=str)
print(len(rows))
