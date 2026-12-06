import warnings

# API schemas deliberately expose a `register` field (contract); pydantic warns it shadows a
# parent attribute name only because of the BaseModel namespace, which is harmless here.
warnings.filterwarnings("ignore", message='Field name "register"')
