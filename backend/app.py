from flask import Flask
from flask_cors import CORS
from flask_migrate import Migrate

from backend.auth.routes import auth_bp
from backend.catalog.routes import catalog_bp
from backend.chat.routes import chat_bp
from backend.extensions import db


def create_app():
    app = Flask(__name__, template_folder='templates')
    CORS(app, supports_credentials=True, allow_origins=["http://localhost:5173"])
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///./testdb.db'
    
    db.init_app(app)
    # Register both sets of models before Alembic reads the metadata.
    from backend import models
    from backend.catalog import models as catalog_models

    Migrate(app, db)

    app.register_blueprint(auth_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(catalog_bp)
    return app
