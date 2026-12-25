"""Offline HTTP handler regression tests. Never opens an existing database."""
import io
import json
import tempfile
from pathlib import Path
import server as s

class Client:
    token = ""
    def makefile(self,*args):
        return io.BytesIO(self.request)
    def sendall(self,data):
        self.response += data
    def call(self,path,payload=None,status=200,verb=None):
        body=json.dumps(payload).encode() if payload is not None else b""
        verb=verb or ("POST" if body else "GET")
        self.request=(f"{verb} /api/{path} HTTP/1.0\r\nHost: localhost\r\n"
            f"Authorization: Bearer {self.token}\r\nContent-Type: application/json\r\n"
            f"Content-Length: {len(body)}\r\n\r\n").encode()+body
        self.response=b""
        s.GoverMateHandler(self,("127.0.0.1",0),None)
        header,raw=self.response.split(b"\r\n\r\n",1)
        assert int(header.split()[1])==status,(path,header,raw)
        return json.loads(raw)
    def register(self,name):
        self.token=self.call("register",dict(username=name,password="test-value-123"))["token"]

def run():
    a,b=Client(),Client()
    a.call("vehicles",status=401)
    a.register("test1")
    b.register("test2")
    a.call("vehicles",dict(name="<bad>",reg_number="bad"),400)
    for kind,total in [("bike",320),("car",450)]:
        v=a.call("vehicles",dict(name=kind,type=kind,reg_number="TEST"+kind),201)
        r=a.call("rides/start",dict(vehicle_id=v["id"],route_name="Live Device GPS"),201)
        path="rides/"+str(r["id"])
        b.call(path,status=404)
        event=dict(lat=18.51,lng=73.83,source="manual")
        a.call(path+"/potholes",dict(event,source="sensor-sim"),400)
        a.call(path+"/potholes",dict(event,lat=91),400)
        for size in ("small","medium","large"):
            a.call(path+"/potholes",dict(event,severity=size),201)
        end=a.call(path+"/end",dict(distance_km=2))
        assert end["ride"]["total_fine"]==end["claim"]["total_fine"]==total
        a.call(path+"/potholes",event,409)
        a.call(path+"/end",{},409)
        for code in ["MoRTH","NHAI","MUNICIPAL","PWD"]:
            c=a.call("claims/submit",dict(ride_id=r["id"],authority_code=code))
            assert c["authority_code"]==code and c["status"]=="saved"
        a.call("claims/submit",dict(ride_id=r["id"],authority_code="unknown"),400)
        assert a.call(path)["claim"]["total_fine"]==total
        print(kind,total,"OK")
    assert b.call("vehicles")==[] and b.call("claims")==[]
    a.call("summary")
    a.call("logout",{})
    a.call("vehicles",status=401)
    a.token=a.call("login",dict(username="test1",password="test-value-123"))["token"]
    assert len(a.call("vehicles"))==2
    a.call("account",{})
    a.call("vehicles",status=401)
    print("All regression checks passed")

if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp:
        s.DATA=Path(tmp)
        s.GoverMateHandler.log_message=lambda *args:None
        run()
