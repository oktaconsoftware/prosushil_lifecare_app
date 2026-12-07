CREATE TABLE "areas" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_shops" (
	"id" serial PRIMARY KEY NOT NULL,
	"place_id" integer,
	"name" varchar(255) NOT NULL,
	"address" text,
	"latitude" numeric,
	"longitude" numeric,
	"photo_url" text,
	"photo_url_2" text,
	"is_verified" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" serial PRIMARY KEY NOT NULL,
	"area_id" integer NOT NULL,
	"name" varchar(255) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "route_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"agent_id" varchar NOT NULL,
	"target_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "targets" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text NOT NULL,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "users_employee_id_unique" UNIQUE("employee_id")
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" serial PRIMARY KEY NOT NULL,
	"agent_id" varchar(255) NOT NULL,
	"medical_shop_id" integer NOT NULL,
	"photo_url" text,
	"order_amount" numeric DEFAULT '0' NOT NULL,
	"collection_amount" numeric DEFAULT '0' NOT NULL,
	"remark" text,
	"latitude" varchar(100),
	"longitude" varchar(100),
	"created_at" timestamp DEFAULT now(),
	"status" varchar(50) DEFAULT 'Pending Review' NOT NULL,
	"payment_method" varchar(50)
);
--> statement-breakpoint
ALTER TABLE "medical_shops" ADD CONSTRAINT "medical_shops_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_medical_shop_id_medical_shops_id_fk" FOREIGN KEY ("medical_shop_id") REFERENCES "public"."medical_shops"("id") ON DELETE no action ON UPDATE no action;