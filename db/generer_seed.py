"""Génère seed.sql : les données de démonstration de Comptoir.

Les enregistrements de l'histoire (Karim, la liste de Yasmine, le lycée, les alertes de stock)
sont fixés à la main ; le reste de l'historique (novembre 2024 à novembre 2026) est tiré au sort
avec une graine fixe, donc le fichier est identique à chaque exécution.
"""
import random, datetime as dt, pathlib
from decimal import Decimal as D, ROUND_HALF_UP

import os
R = random.Random(int(os.environ.get('GRAINE', '233')))
AUJ = dt.datetime(2026, 11, 5, 10, 42)
DEBUT = dt.datetime(2024, 11, 1, 8, 30)
OUT = []


def q(v):
    if v is None: return 'NULL'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, D)): return str(v)
    if isinstance(v, float): return repr(v)
    # Heure locale du Maroc, sans décalage écrit : la session (SET timezone = 'Africa/Casablanca') applique le bon décalage
    # à chaque date (UTC+1 jusqu'au 20/09/2026 sauf pendant le ramadan, UTC+0 depuis le retour à l'heure GMT).
    if isinstance(v, dt.datetime): return "'" + v.strftime('%Y-%m-%d %H:%M:%S') + "'"
    if isinstance(v, dt.date): return "'" + v.isoformat() + "'"
    return "'" + str(v).replace("'", "''") + "'"


def insert(table, cols, rows, chunk=200):
    if not rows: return
    OUT.append(f'\n-- {table} ({len(rows)} lignes)')
    for i in range(0, len(rows), chunk):
        vals = ',\n'.join('  (' + ', '.join(q(v) for v in r) + ')' for r in rows[i:i + chunk])
        OUT.append(f'INSERT INTO {table} ({", ".join(cols)}) VALUES\n{vals};')


def r2(x):
    return D(x).quantize(D('0.01'), rounding=ROUND_HALF_UP)


# ------------------------------------------------------------------ références (le sujet)
TYPES = [('PU', 'Secteur public'), ('PA', 'Particulier'), ('LI', 'Profession libérale'), ('AS', 'Association'), ('DI', 'Divers')]
FAMILLES = [('PA', 'Papeterie'), ('BU', 'Bureautique'), ('FO', 'Fourniture'), ('LI', 'Librairie')]
CONDITIONS = [('LIV', 'À la livraison'), ('T30', 'À 30 jours')]

# ------------------------------------------------------------------ équipe
USERS = [(1, 'Mehdi Alami', 'mehdi@comptoir.example', 'ADMIN'), (2, 'Sara Bennani', 'sara@comptoir.example', 'COMMERCIAL'),
         (3, 'Youssef Amrani', 'youssef@comptoir.example', 'MAGASINIER'), (4, 'Nadia Berrada', 'nadia@comptoir.example', 'COMPTABLE')]

# ------------------------------------------------------------------ fournisseurs (6 actifs, 8 anciens)
FOURN = {
    1: ('Papeterie Centrale', 'Casablanca', False), 2: ('Maroc Bureau Service', 'Rabat', False),
    3: ('Papeteries du Maghreb', 'Casablanca', True), 4: ('Fourniture Express', 'Marrakech', False),
    5: ('Bureau Plus Distribution', 'Rabat', True), 6: ('Librairie du Nord', 'Tanger', False),
    7: ('Office Distribution', 'Fès', False), 8: ('Atlas Fournitures', 'Tanger', True),
    9: ('Plastiques Atlantique', 'El Jadida', False), 10: ('Encres et Toners du Centre', 'Meknès', False),
    11: ('Al Kalam Diffusion', 'Casablanca', True), 12: ('Encres du Sud', 'Agadir', True),
    13: ('Diffusion Scolaire', 'Kénitra', False), 14: ('Cartonnages de Safi', 'Safi', True),
}
FOURN_INFO = {3: ('Salma Idrissi', 3, 'Paiement à 60 jours, franco dès 3 000,00 HT'), 5: ('Omar Tahiri', 5, 'Paiement à 45 jours'),
              8: ('Rachid Bennis', 4, 'Paiement à 30 jours'), 11: ('Laila Fassi', 7, 'Paiement à 60 jours'),
              12: ('Anas Belkadi', 6, 'Paiement à 30 jours'), 14: ('Hicham Zerouali', 1, 'Paiement comptant')}

# ------------------------------------------------------------------ catalogue : 310 références, 248 actives
# (id, désignation, prix HT, famille, rayon, fournisseur, stock, seuil, retour prévu)
STORY_PRODUITS = [
    (21, 'Cahier 96 pages grands carreaux', '8.00', 'PA', 'Cahiers', 3, 1240, 300, None),
    (22, 'Cahier 192 pages grands carreaux', '14.00', 'PA', 'Cahiers', 3, 610, 150, None),
    (23, 'Cahier de travaux pratiques', '11.00', 'PA', 'Cahiers', 3, 180, 60, None),
    (24, 'Cahier 96 pages petits carreaux', '8.00', 'PA', 'Cahiers', 3, 420, 100, None),
    (25, 'Cahier de dessin A4', '10.00', 'PA', 'Cahiers', 3, 140, 40, None),
    (26, 'Protège-cahiers, lot de 12', '24.00', 'PA', 'Cahiers', 14, 95, 30, None),
    (31, 'Ramette A4 80 g, 500 feuilles', '48.00', 'PA', 'Papier', 3, 340, 100, None),
    (32, 'Ramette A3 80 g, 500 feuilles', '99.00', 'PA', 'Papier', 3, 12, 20, None),
    (33, 'Ramette A4 90 g, 500 feuilles', '62.00', 'PA', 'Papier', 3, 120, 40, None),
    (34, 'Papier millimétré A4, 50 feuilles', '20.00', 'PA', 'Papier', 3, 75, 20, None),
    (36, 'Papier couleur A4 pastel, 250 feuilles', '40.00', 'PA', 'Papier', 3, 64, 20, None),
    (38, 'Papier calque A4, 50 feuilles', '35.00', 'PA', 'Papier', 3, 0, 15, dt.date(2026, 11, 12)),
    (40, 'Bristol A4 blanc 250 g, 50 feuilles', '28.00', 'PA', 'Fiches et bristol', 3, 14, 25, None),
    (41, 'Fiches bristol A5 lignées, lot de 100', '15.00', 'PA', 'Fiches et bristol', 3, 11, 20, None),
    (45, 'Enveloppes C5 blanches, lot de 50', '30.00', 'PA', 'Enveloppes', 3, 9, 20, None),
    (52, 'Bloc-notes A5 ligné, 80 feuilles', '12.00', 'PA', 'Blocs et notes', 3, 260, 60, None),
    (62, 'Notes repositionnables 76 × 76', '18.00', 'PA', 'Blocs et notes', 3, 210, 50, None),
    (104, 'Classeur à levier dos 8 cm', '22.50', 'FO', 'Classement', 8, 86, 60, None),
    (112, 'Crayons de couleur, boîte de 24', '45.00', 'FO', 'Écriture', 8, 130, 30, None),
    (118, 'Surligneurs pastel, lot de 6', '42.00', 'FO', 'Écriture', 8, 150, 40, None),
    (126, 'Règle plate 30 cm', '6.00', 'FO', 'Géométrie', 8, 310, 50, None),
    (131, 'Colle en bâton, lot de 3', '16.00', 'FO', 'Petit matériel', 8, 220, 50, None),
    (140, 'Stylo bille bleu, lot de 4', '12.00', 'FO', 'Écriture', 8, 420, 80, None),
    (141, 'Stylo bille bleu, boîte de 50', '89.00', 'FO', 'Écriture', 8, 38, 20, None),
    (156, 'Compas à bague universelle', '27.00', 'FO', 'Géométrie', 8, 64, 20, None),
    (157, 'Compas en métal, avec étui', '18.00', 'FO', 'Géométrie', 8, 48, 15, None),
    (201, 'Agrafeuse 24/6', '65.00', 'BU', 'Agrafage et perforation', 5, 9, 15, None),
    (215, 'Calculatrice collège', '79.00', 'BU', 'Calculatrices', 5, 3, 10, None),
    (302, 'Dictionnaire de poche français', '120.00', 'LI', 'Dictionnaires', 11, 0, 5, dt.date(2026, 11, 20)),
    (303, 'Atlas scolaire du Maroc', '85.00', 'LI', 'Atlas et cartes', 11, 0, 4, dt.date(2026, 11, 20)),
]
CATALOGUE = {  # rayon : [(désignation, prix HT)], complété jusqu'au nombre voulu
    ('PA', 'Papier', 3): [('Ramette A4 75 g, 500 feuilles', '42.00'), ('Ramette A4 recyclée 80 g', '52.00'), ('Papier photo A4 brillant, 20 feuilles', '38.00'),
        ('Papier kraft, rouleau de 1 m', '24.00'), ('Papier dessin A3, 20 feuilles', '26.00'), ('Papier couleur A4 vif, 250 feuilles', '44.00'),
        ('Papier A4 100 g, 250 feuilles', '46.00'), ('Papier carbone A4, 10 feuilles', '9.00'), ('Papier calque A3, 50 feuilles', '58.00'),
        ('Ramette A5 80 g, 500 feuilles', '28.00'), ('Papier pour traceur, rouleau 610 mm', '189.00'), ('Papier cartonné A4 160 g, 100 feuilles', '39.00'),
        ('Papier crépon, lot de 10', '22.00'), ('Papier métallisé A4, 10 feuilles', '18.00'), ('Feuilles simples A4 perforées, 100 feuilles', '15.00'),
        ('Papier millimétré A3, 25 feuilles', '24.00')],
    ('PA', 'Cahiers', 3): [('Cahier 48 pages grands carreaux', '4.50'), ('Cahier 48 pages petits carreaux', '4.50'), ('Cahier 288 pages grands carreaux', '22.00'),
        ('Cahier de musique', '9.00'), ('Cahier de textes', '14.00'), ("Cahier d'écriture arabe, 48 pages", '5.00'), ('Cahier spirale A4, 180 pages', '25.00'),
        ('Cahier spirale A5, 100 pages', '12.00'), ('Cahier de brouillon, 96 pages', '5.00'), ('Cahier de poésie, 48 pages', '6.00'),
        ('Cahier 24 × 32, 96 pages', '13.00'), ('Cahier de liaison', '9.00'), ('Cahier 140 pages, couverture plastique', '15.00'),
        ('Cahier de travaux pratiques, 48 pages', '7.00'), ('Répertoire A5', '16.00'), ('Agenda scolaire 2026-2027', '35.00'),
        ('Carnet de vocabulaire', '7.00'), ('Cahier à rabat, 96 pages', '11.00')],
    ('PA', 'Blocs et notes', 3): [('Bloc-notes A4 quadrillé', '16.00'), ('Bloc-notes A6', '6.00'), ('Notes repositionnables 38 × 51, lot de 3', '14.00'),
        ('Notes repositionnables couleurs 76 × 76', '22.00'), ('Marque-pages repositionnables', '12.00'), ('Bloc de cours A4 perforé, 160 pages', '24.00'),
        ('Bloc sténo', '8.00'), ('Bloc de dessin A3', '32.00'), ('Carnet à spirale A6', '7.00'), ('Bloc-notes magnétique', '15.00'),
        ('Cube de notes, 500 feuilles', '26.00'), ('Bloc mémo adhésif ligné', '11.00')],
    ('PA', 'Enveloppes', 3): [('Enveloppes DL blanches, lot de 50', '24.00'), ('Enveloppes C4 kraft, lot de 25', '32.00'), ('Enveloppes à fenêtre DL, lot de 50', '27.00'),
        ('Enveloppes C5 kraft, lot de 50', '28.00'), ('Pochettes à bulles, lot de 10', '35.00'), ('Enveloppes C6, lot de 100', '30.00'),
        ('Enveloppes 229 × 324, lot de 25', '38.00'), ('Enveloppes couleur C6, lot de 20', '16.00'), ('Pochettes autocollantes C4, lot de 50', '54.00'),
        ('Enveloppes de paie, lot de 100', '42.00'), ('Enveloppes renforcées C4, lot de 10', '29.00')],
    ('PA', 'Fiches et bristol', 3): [('Fiches bristol A6 lignées, lot de 100', '9.00'), ('Fiches bristol A5 quadrillées, lot de 100', '15.00'), ('Bristol A4 couleur, 50 feuilles', '32.00'),
        ('Fiches de révision A5, lot de 50', '11.00'), ('Bristol A3 blanc, 25 feuilles', '34.00'), ('Boîte à fiches A6', '19.00'),
        ('Fiches perforées A5, lot de 100', '14.00'), ('Intercalaires bristol A4, lot de 12', '12.00')],
    ('FO', 'Écriture', 8): [('Stylo bille noir, lot de 4', '12.00'), ('Stylo bille rouge, lot de 4', '12.00'), ('Stylo gel bleu, lot de 3', '18.00'),
        ('Stylo plume scolaire', '38.00'), ('Cartouches d\'encre bleue, boîte de 30', '24.00'), ('Crayons à papier HB, lot de 12', '18.00'),
        ('Feutres de coloriage, boîte de 24', '36.00'), ('Feutres fins, lot de 10', '29.00'), ('Marqueurs effaçables, lot de 4', '28.00'),
        ('Marqueur permanent noir', '9.00'), ('Crayons de cire, boîte de 12', '15.00'), ('Effaceur, lot de 2', '10.00'),
        ('Stylo quatre couleurs', '14.00'), ('Porte-mine 0,5 mm', '16.00'), ('Mines 0,5 mm HB, tube de 12', '5.00'),
        ('Surligneurs fluo, lot de 4', '22.00'), ('Crayons de couleur, boîte de 12', '26.00'), ('Craies blanches, boîte de 100', '19.00'),
        ('Craies de couleur, boîte de 100', '24.00'), ('Feutres pour tableau blanc, lot de 4', '30.00')],
    ('FO', 'Classement', 14): [('Classeur à levier dos 5 cm', '19.00'), ('Classeur 4 anneaux A4', '14.00'), ('Chemises cartonnées, lot de 50', '45.00'),
        ('Pochettes perforées, lot de 100', '22.00'), ('Intercalaires A4, 6 positions', '7.00'), ('Boîte d\'archives dos 10 cm', '12.00'),
        ('Trieur 12 compartiments', '48.00'), ('Porte-vues 40 vues', '18.00'), ('Chemises à élastique', '6.00'), ('Parapheur 18 compartiments', '65.00'),
        ('Sous-chemises, lot de 100', '32.00'), ('Classeur à levier dos 8 cm couleur', '24.00'), ('Boîte de classement à élastique', '11.00'),
        ('Pochettes coin, lot de 100', '26.00'), ('Étiquettes de classeur, lot de 10', '8.00'), ('Corbeille à courrier', '29.00'),
        ('Range-revues', '17.00'), ('Chemise à rabats A4', '5.00'), ('Classeur souple A4', '9.00')],
    ('FO', 'Géométrie', 8): [('Équerre 21 cm', '8.00'), ('Rapporteur 180°', '5.00'), ('Kit de géométrie', '24.00'), ('Règle plate 20 cm', '4.00'),
        ('Règle de tableau 1 m', '45.00'), ('Équerre de tableau', '52.00'), ('Compas de tableau', '68.00'), ('Règle souple 30 cm', '7.00'),
        ('Rapporteur 360°', '9.00')],
    ('FO', 'Petit matériel', 8): [('Ciseaux scolaires', '12.00'), ('Ciseaux de bureau 21 cm', '18.00'), ('Gomme blanche, lot de 2', '6.00'),
        ('Taille-crayon double', '5.00'), ('Trousse simple', '25.00'), ('Trousse garnie', '68.00'), ('Colle liquide 100 ml', '9.00'),
        ('Ruban adhésif, lot de 6', '15.00'), ('Dévidoir de ruban adhésif', '22.00'), ('Trombones, boîte de 100', '6.00'),
        ('Punaises, boîte de 100', '7.00'), ('Élastiques, sachet de 100 g', '9.00'), ('Ardoise blanche', '19.00'), ('Pâte à fixer', '11.00'),
        ('Cutter de bureau', '14.00'), ('Correcteur en ruban', '13.00'), ('Pinces double clip, lot de 12', '16.00')],
    ('BU', 'Calculatrices', 5): [('Calculatrice scientifique', '180.00'), ('Calculatrice de poche', '32.00'), ('Calculatrice de bureau 12 chiffres', '95.00'),
        ('Calculatrice graphique', '890.00'), ('Calculatrice imprimante', '420.00'), ('Calculatrice primaire', '45.00'),
        ('Calculatrice financière', '350.00'), ('Calculatrice solaire', '58.00'), ('Calculatrice lycée', '210.00')],
    ('BU', 'Agrafage et perforation', 5): [('Agrafes 24/6, boîte de 1 000', '9.00'), ('Perforatrice 2 trous', '48.00'), ('Perforatrice 4 trous', '120.00'),
        ('Agrafeuse pince', '85.00'), ('Agrafeuse grande capacité', '240.00'), ('Agrafes 23/10, boîte de 1 000', '18.00'), ('Dégrafeuse', '12.00'),
        ('Mini agrafeuse', '22.00'), ('Relieuse à anneaux', '1450.00'), ('Anneaux de reliure, lot de 100', '75.00'), ('Couvertures de reliure, lot de 100', '95.00')],
    ('BU', 'Consommables', 12): [('Toner laser noir', '520.00'), ('Toner laser couleur', '690.00'), ('Cartouche jet d\'encre noire', '180.00'),
        ('Cartouche jet d\'encre couleur', '210.00'), ('Tambour laser', '780.00'), ('Ruban pour calculatrice', '25.00'), ('Rouleaux thermiques, lot de 10', '65.00'),
        ('Étiquettes A4, 100 feuilles', '140.00'), ('Clé USB 32 Go', '75.00'), ('Clé USB 64 Go', '110.00'), ('Piles AA, lot de 4', '28.00'),
        ('Piles AAA, lot de 4', '28.00'), ('Bouteilles d\'encre, lot de 4', '160.00'), ('Toner photocopieur', '890.00'), ('Film de plastification A4, 100', '120.00'),
        ('Papier pour étiqueteuse', '95.00')],
    ('BU', 'Petit équipement', 5): [('Plastifieuse A4', '450.00'), ('Massicot A4', '390.00'), ('Destructeur de documents', '980.00'), ('Lampe de bureau LED', '220.00'),
        ('Tableau blanc 90 × 60', '420.00'), ('Tableau en liège 60 × 40', '160.00'), ('Étiqueteuse', '380.00'), ('Horloge murale', '120.00'),
        ('Porte-badge, lot de 10', '45.00'), ('Tapis de souris', '35.00'), ('Rallonge multiprise', '95.00'), ('Support de documents', '75.00'),
        ('Pointeur laser', '150.00')],
    ('LI', 'Dictionnaires', 11): [('Dictionnaire français-arabe', '160.00'), ('Dictionnaire anglais-français', '140.00'), ('Dictionnaire des synonymes', '95.00'),
        ('Dictionnaire scolaire illustré', '180.00'), ('Bescherelle de conjugaison', '75.00'), ('Dictionnaire arabe scolaire', '130.00'), ('Dictionnaire espagnol-français', '140.00')],
    ('LI', 'Parascolaire', 11): [('Cahier de vacances CP', '45.00'), ('Cahier de vacances CE1', '45.00'), ('Cahier de vacances CM2', '48.00'),
        ('Annales du baccalauréat, mathématiques', '85.00'), ('Annales du baccalauréat, physique', '85.00'), ('Grammaire française, collège', '68.00'),
        ('Mathématiques, exercices corrigés, 1re année collège', '55.00'), ('Révisions du brevet', '72.00'), ('Lecture CP, méthode syllabique', '58.00'),
        ('Anglais facile, collège', '62.00'), ('Atelier d\'écriture, primaire', '49.00'), ('Calcul mental, primaire', '39.00'),
        ('Fiches de révision, lycée', '65.00'), ('Orthographe, 100 dictées', '52.00'), ('Sciences de la vie, exercices', '58.00')],
    ('LI', 'Atlas et cartes', 11): [('Carte murale du Maroc', '120.00'), ('Atlas du monde', '150.00'), ('Globe terrestre 30 cm', '320.00'), ('Carte murale du monde', '120.00'), ('Atlas historique', '165.00')],
    ('LI', 'Romans jeunesse', 11): [('Le Petit Prince', '45.00'), ('Contes des Mille et Une Nuits', '65.00'), ('Le Tour du monde en 80 jours', '42.00'),
        ('Les Misérables, édition jeunesse', '55.00'), ('La Boîte à merveilles', '38.00'), ('Le Vieil Homme et la Mer', '40.00'), ('Antigone', '32.00'),
        ('Le Dernier Jour d\'un condamné', '30.00'), ('Il était une fois un vieux couple heureux', '48.00'), ('Contes du Maroc', '58.00'),
        ('Robinson Crusoé, édition jeunesse', '44.00'), ('Le Lion et la Souris, album', '36.00')],
}
COMPTES = {('PA', 'Papier'): 22, ('PA', 'Cahiers'): 24, ('PA', 'Blocs et notes'): 14, ('PA', 'Enveloppes'): 12, ('PA', 'Fiches et bristol'): 10,
           ('FO', 'Écriture'): 24, ('FO', 'Classement'): 20, ('FO', 'Géométrie'): 12, ('FO', 'Petit matériel'): 18,
           ('BU', 'Calculatrices'): 10, ('BU', 'Agrafage et perforation'): 12, ('BU', 'Consommables'): 16, ('BU', 'Petit équipement'): 13,
           ('LI', 'Dictionnaires'): 8, ('LI', 'Parascolaire'): 15, ('LI', 'Atlas et cartes'): 6, ('LI', 'Romans jeunesse'): 12}
PLAGES = {'PA': range(1, 91), 'FO': range(91, 176), 'BU': range(176, 241), 'LI': range(241, 311)}
IMAGES = {21: 'cahier-bleu.svg', 22: 'cahier-menthe.svg', 31: 'ramette.svg', 32: 'ramette.svg', 36: 'papier-couleur.svg', 38: 'calque.svg',
          40: 'bristol.svg', 41: 'fiches.svg', 45: 'enveloppe.svg', 52: 'bloc-notes.svg', 62: 'notes.svg', 25: 'carnet-dessin.svg',
          104: 'classeur.svg', 112: 'crayons.svg', 118: 'surligneurs.svg', 126: 'regle.svg', 140: 'stylo.svg', 156: 'compas.svg', 157: 'compas.svg',
          201: 'agrafeuse.svg', 215: 'calculatrice.svg', 24: 'cahier-bleu.svg', 33: 'ramette.svg', 141: 'stylo.svg', 161: 'gomme.svg',
          168: 'trombone.svg'}

RP = random.Random(7)  # tirage du catalogue, indépendant des commandes
produits = {}
for (pid, des, prix, fam, rayon, four, stock, seuil, retour) in STORY_PRODUITS:
    produits[pid] = dict(id=pid, des=des, prix=D(prix), fam=fam, rayon=rayon, four=four, stock=stock, seuil=seuil, retour=retour, archive=False)
story_par_rayon = {}
for p in produits.values():
    story_par_rayon[(p['fam'], p['rayon'])] = story_par_rayon.get((p['fam'], p['rayon']), 0) + 1
for fam, plage in PLAGES.items():
    libres = [i for i in plage if i not in produits]
    rayons = [(k, v) for k, v in COMPTES.items() if k[0] == fam]
    actifs = []
    for (f, ray), n in rayons:
        cle = next(c for c in CATALOGUE if c[0] == f and c[1] == ray)
        noms = CATALOGUE[cle]
        besoin = n - story_par_rayon.get((f, ray), 0)
        assert len(noms) >= besoin, (ray, len(noms), besoin)
        actifs += [(f, ray, cle[2], nom, prix) for nom, prix in noms[:besoin]]
    nb_archives = len(libres) - len(actifs)
    archives_ids = set(RP.sample(libres[:len(libres) * 2 // 3], nb_archives))
    ids_actifs = [i for i in libres if i not in archives_ids]
    for pid, (f, ray, four, nom, prix) in zip(ids_actifs, actifs):
        prix = D(prix)
        seuil = 10 if prix > 150 else 20 if prix > 40 else 40 if prix > 12 else 80
        stock = RP.randint(int(seuil * 1.2), int(seuil * 3.2))
        produits[pid] = dict(id=pid, des=nom, prix=prix, fam=f, rayon=ray, four=four, stock=stock, seuil=seuil, retour=None, archive=False)
    modeles = [p for p in produits.values() if p['fam'] == fam and not p['archive']]
    for pid in sorted(archives_ids):
        m = RP.choice(modeles)
        produits[pid] = dict(id=pid, des=m['des'] + ', ancien modèle', prix=r2(m['prix'] * D('0.9')), fam=fam, rayon=m['rayon'], four=m['four'],
                             stock=0, seuil=0, retour=None, archive=True)
assert len(produits) == 310 and sum(1 for p in produits.values() if not p['archive']) == 248

# ------------------------------------------------------------------ clients : 248, dont 37 comptes pro
VILLES = [('Safi', 46000, 38), ('Casablanca', 20000, 20), ('Rabat', 10000, 13), ('Marrakech', 40000, 9), ('Fès', 30000, 8), ('Agadir', 80000, 6),
          ('Tanger', 90000, 4), ('El Jadida', 24000, 3), ('Essaouira', 44000, 2), ('Meknès', 50000, 2), ('Kénitra', 14000, 2)]
PRENOMS = ['Amine', 'Salma', 'Youssef', 'Imane', 'Omar', 'Khadija', 'Mehdi', 'Nora', 'Hamza', 'Sanaa', 'Ayoub', 'Meryem', 'Reda', 'Hajar', 'Anas',
           'Ghita', 'Ilyas', 'Kenza', 'Soufiane', 'Zineb', 'Bilal', 'Asmae', 'Nabil', 'Houda', 'Taha', 'Loubna', 'Ismail', 'Rim', 'Adil', 'Wiam']
NOMS = ['Alaoui', 'Bennani', 'Tazi', 'El Fassi', 'Berrada', 'Chraibi', 'Lahlou', 'Kettani', 'Benjelloun', 'Sqalli', 'Amrani', 'Idrissi', 'Ouazzani',
        'Bouzid', 'El Amrani', 'Naciri', 'Zniber', 'Benkirane', 'Lamrani', 'Hajji', 'Saidi', 'Mernissi', 'Tahiri', 'Filali', 'Rami', 'Belghiti']
PU_NOMS = ['Lycée Al Farabi', 'Collège Ibn Rochd', 'École primaire Al Andalous', 'Lycée technique Safi', 'Collège Al Wahda', 'École primaire Ibn Sina',
           'Lycée Moulay Ismail', 'Collège Al Khawarizmi', 'École primaire Al Amal', 'Lycée Ibn Toufail', 'Collège Annahda', 'École primaire Al Majd',
           'Lycée Al Kindi', 'Collège Ibn Battouta', 'École primaire Ennour', 'Centre de formation professionnelle', 'Lycée Al Idrissi',
           'Collège Al Massira Nord', 'École primaire Al Fath', 'Délégation provinciale de l\'éducation', 'Lycée Abdelkrim Khattabi', 'Collège Ibn Zohr']
LI_NOMS = ['Cabinet', 'Dr', 'Maître', 'Fiduciaire', 'Architecte', 'Pharmacien']
AS_NOMS = ['Association Al Ihsane', 'Association Tifawin', 'Association des parents d\'élèves', 'Association Al Karama', 'Association Atlas Jeunesse',
           'Association Nour Al Maarifa', 'Association Al Wifaq', 'Association Bab Chaaba', 'Association Les Petits Lecteurs', 'Association Assafa',
           'Association Al Mostakbal', 'Association Tadamoun', 'Association Hirfa']
DI_NOMS = ['Imprimerie Al Fajr', 'Pharmacie Al Badr', 'Librairie Al Manar', 'Société Atlas Transit', 'Cabinet de traduction Lisan', 'Hôtel Mogador Bleu',
           'Clinique Al Hayat', 'Agence Safi Voyages', 'Garage Al Wafa', 'Boulangerie Assalam', 'Auto-école Ennajah', 'Centre de langues Babel',
           'Crèche Les Lutins', 'Bureau d\'études Oumnia', 'Société de nettoyage Lamaa', 'Pharmacie Annasr', 'Imprimerie Taha',
           'Café littéraire Alif', 'Restaurant Dar Safi', 'Studio photo Lumière', 'Centre de soutien Al Ilm', 'Coopérative Argan Safi',
           'Cybercafé Net', 'Transports Oualidia', 'Menuiserie Al Atlas']
STORY_CLIENTS = {
    7: dict(nom='Collège Al Massira', t='PU', ville='Safi', r=10, pro=True, orig='COMPTOIR', plafond=40000, contact='Mme Rachida Benali, intendante'),
    14: dict(nom='Lycée Ibn Khaldoun', t='PU', ville='Safi', rue='Avenue Ibn Khaldoun', r=10, pro=True, orig='COMPTOIR', plafond=30000,
             ice='001234567000089', contact='M. Hamid Ouazzani, économe', tel='05 12 34 56 78',
             note="Grosse commande à chaque rentrée, fin août. Prévenir Youssef pour réserver les cahiers dès juillet."),
    19: dict(nom='École privée Les Orangers', t='DI', ville='Safi', r=5, pro=True, orig='COMPTOIR', plafond=25000, contact='Mme Siham Lahlou, direction'),
    27: dict(nom='Cabinet Benjelloun', t='LI', ville='Casablanca', r=5, pro=True, orig='COMPTOIR', plafond=15000, contact='Me Karim Benjelloun'),
    31: dict(nom='Association Al Amal', t='AS', ville='Marrakech', r=8, pro=True, orig='BOUTIQUE', plafond=10000, contact='Mme Nadia Saidi, présidente'),
    45: dict(nom='Dr Amina Tazi', t='LI', ville='Fès', r=0, pro=False, orig='BOUTIQUE'),
    52: dict(nom='Imprimerie Atlas', t='DI', ville='Agadir', r=5, pro=True, orig='COMPTOIR', plafond=15000, contact='M. Said Ait Taleb'),
    63: dict(nom='Pharmacie Ennour', t='DI', ville='Safi', r=0, pro=False, orig='COMPTOIR'),
    88: dict(nom='Fatima Zahra Alaoui', t='PA', ville='Casablanca', r=0, pro=False, orig='BOUTIQUE'),
    101: dict(nom='Fiduciaire Chraibi', t='LI', ville='Safi', r=5, pro=True, orig='COMPTOIR', plafond=15000, contact='M. Adil Chraibi'),
    247: dict(nom='Hamza Lahlou', t='PA', ville='Tanger', r=0, pro=False, orig='BOUTIQUE', cree=dt.datetime(2026, 11, 2, 12, 5)),
    248: dict(nom='Karim El Idrissi', t='PA', ville='Rabat', rue='12 rue des Lilas, Agdal', cp='10090', r=0, pro=False, orig='BOUTIQUE',
              email='karim@example.com', tel='06 12 34 56 78', cree=dt.datetime(2026, 11, 5, 10, 24)),
}
types_restants = ['PU'] * 22 + ['PA'] * 147 + ['LI'] * 29 + ['AS'] * 13 + ['DI'] * 25
R.shuffle(types_restants)
pros_par_type = {'PU': 14, 'LI': 6, 'AS': 4, 'DI': 6}
clients = {}
pu_i = li_i = as_i = di_i = 0
for cid in range(1, 249):
    if cid in STORY_CLIENTS:
        s = STORY_CLIENTS[cid]
        v = next(x for x in VILLES if x[0] == s['ville'])
        clients[cid] = dict(id=cid, nom=s['nom'], t=s['t'], ville=s['ville'], rue=s.get('rue'), cp=s.get('cp', str(v[1])), r=s['r'], pro=s['pro'],
                            orig=s['orig'], plafond=s.get('plafond'), ice=s.get('ice'), contact=s.get('contact'), tel=s.get('tel'), email=s.get('email'),
                            note=s.get('note'), cree=s.get('cree'))
        continue
    t = types_restants.pop()
    ville = R.choices(VILLES, weights=[v[2] for v in VILLES])[0]
    if t == 'PA':
        nom = f'{R.choice(PRENOMS)} {R.choice(NOMS)}'
    elif t == 'PU':
        nom = PU_NOMS[pu_i]; pu_i += 1
    elif t == 'LI':
        pre = LI_NOMS[li_i % len(LI_NOMS)]; li_i += 1
        nom = f'{pre} {R.choice(NOMS)}' if pre in ('Cabinet', 'Fiduciaire') else f'{pre} {R.choice(PRENOMS)} {R.choice(NOMS)}'
    elif t == 'AS':
        nom = AS_NOMS[as_i]; as_i += 1
    else:
        nom = DI_NOMS[di_i]; di_i += 1
    pro = False
    if t in pros_par_type and pros_par_type[t] > 0:
        pro = True; pros_par_type[t] -= 1
    r = (10 if t == 'PU' else R.choice([5, 5, 8, 10, 12])) if pro else 0
    clients[cid] = dict(id=cid, nom=nom, t=t, ville=ville[0], rue=None, cp=str(ville[1]), r=r, pro=pro,
                        orig='BOUTIQUE' if t == 'PA' and R.random() < .7 else 'COMPTOIR', plafond=(R.choice([10000, 15000, 20000, 30000]) if pro else None),
                        ice=None, contact=None, tel=None, email=None, note=None, cree=None)
assert sum(c['pro'] for c in clients.values()) == 37
for cid, mail in {7: 'intendance@al-massira.example', 14: 'economat@lycee-ibnkhaldoun.example', 19: 'direction@les-orangers.example',
                  27: 'cabinet@benjelloun.example', 31: 'contact@al-amal.example', 52: 'compta@imprimerie-atlas.example',
                  101: 'contact@fiduciaire-chraibi.example', 45: 'amina.tazi@example.com', 88: 'fatima.alaoui@example.com',
                  247: 'hamza.lahlou@example.com'}.items():
    clients[cid]['email'] = mail
for c in clients.values():
    if c['pro'] and not c['ice']:
        c['ice'] = f'00{(c["id"] * 104729) % 10**9:09d}000{c["id"] % 97:02d}'[:15]
    if c['tel'] is None:
        c['tel'] = f'06 12 34 {c["id"] // 100:02d} {c["id"] % 100:02d}' if c['t'] == 'PA' else f'05 12 34 {c["id"] // 100:02d} {c["id"] % 100:02d}'
    if c['email'] is None and c['orig'] == 'BOUTIQUE':
        base = c['nom'].lower().replace(' ', '.').replace("'", '')
        for a, b in (('é', 'e'), ('è', 'e'), ('ô', 'o'), ('î', 'i'), ('ç', 'c')): base = base.replace(a, b)
        c['email'] = f'{base}.{c["id"]}@example.com'

# ------------------------------------------------------------------ commandes : 1 206, de novembre 2024 au 5 novembre 2026
POIDS_MOIS = {1: .9, 2: .85, 3: .95, 4: .85, 5: .9, 6: 1.0, 7: .8, 8: 1.3, 9: 1.8, 10: 1.6, 11: 1.0, 12: .8}
pop = {pid: 1.0 for pid, p in produits.items()}
for pid, w in {31: 14, 21: 16, 22: 9, 104: 7, 141: 5, 215: 4, 140: 8, 33: 4, 62: 5, 112: 5, 118: 4, 126: 5, 131: 5, 26: 4, 52: 4}.items():
    pop[pid] = w

# commandes de l'histoire (fixées)
L_YASMINE = [(21, 8), (22, 4), (112, 1), (215, 1), (26, 1), (140, 1), (118, 1), (126, 1), (131, 1)]
STORY_CMD = {
    1194: dict(c=88, d=dt.datetime(2026, 11, 1, 19, 12), canal='WEB', cond='LIV', st='LIVREE', lignes=[(36, 1), (62, 2), (140, 1)]),
    1195: dict(c=None, d=dt.datetime(2026, 11, 1, 21, 40), canal='WEB', cond='LIV', st='EXPEDIEE', lignes=None),
    1196: dict(c=None, d=dt.datetime(2026, 11, 2, 8, 5), canal='WEB', cond='LIV', st='EXPEDIEE', lignes=None),
    1197: dict(c=247, d=dt.datetime(2026, 11, 2, 12, 12), canal='WEB', cond='LIV', st='ANNULEE', lignes=[(140, 2), (52, 2)]),
    1198: dict(c=52, d=dt.datetime(2026, 11, 2, 17, 30), canal='COMPTOIR', cond='T30', st='BROUILLON', lignes=[(31, 40), (33, 20), (45, 10), (62, 20), (40, 30)]),
    1199: dict(c=27, d=dt.datetime(2026, 11, 3, 9, 5), canal='COMPTOIR', cond='T30', st='LIVREE', lignes=[(31, 25), (104, 20), (141, 3), (62, 10), (201, 2)]),
    1200: dict(c=31, d=dt.datetime(2026, 11, 3, 10, 47), canal='WEB', cond='LIV', st='EXPEDIEE', lignes=[(21, 40), (22, 20), (140, 10), (112, 5), (131, 10)]),
    1201: dict(c=101, d=dt.datetime(2026, 11, 3, 16, 2), canal='COMPTOIR', cond='LIV', st='EXPEDIEE', lignes=[(31, 10), (104, 4)]),
    1202: dict(c=19, d=dt.datetime(2026, 11, 3, 17, 48), canal='COMPTOIR', cond='T30', st='CONFIRMEE', lignes=[(21, 120), (22, 60), (140, 30), (112, 20), (126, 10)]),
    1203: dict(c=88, d=dt.datetime(2026, 11, 4, 7, 58), canal='WEB', cond='LIV', st='NOUVELLE', lignes=[(52, 3), (62, 4), (140, 2), (45, 2)]),
    1204: dict(c=45, d=dt.datetime(2026, 11, 4, 8, 41), canal='WEB', cond='LIV', st='NOUVELLE', lignes=[(31, 2), (62, 2), (141, 1), (118, 1)]),
    1205: dict(c=14, d=dt.datetime(2026, 11, 4, 9, 14), canal='COMPTOIR', cond='T30', st='EN_PREPARATION', lignes=[(31, 20), (104, 30), (201, 5), (141, 4)]),
    1206: dict(c=248, d=dt.datetime(2026, 11, 5, 10, 24), canal='WEB', cond='LIV', st='NOUVELLE', lignes=L_YASMINE),
}
N_HIST = 1193
# dates de l'historique, réparties selon la saison scolaire et +9 % la deuxième année
jours = []
d = DEBUT.date()
fin_hist = dt.date(2026, 11, 1)
while d < fin_hist:
    w = POIDS_MOIS[d.month] * (1.09 if d >= dt.date(2025, 11, 1) else 1.0) * (0.25 if d.weekday() == 6 else 1.0)
    jours.append((d, w))
    d += dt.timedelta(days=1)
tot = sum(w for _, w in jours)
dates = []
for d, w in jours:
    n = w / tot * N_HIST
    dates += [d] * int(n)
reste = N_HIST - len(dates)
dates += [d for d, _ in R.choices(jours, weights=[w for _, w in jours], k=reste)]
dates.sort()
horo = []
for d in dates:
    h = R.choice([8, 9, 9, 10, 10, 11, 11, 12, 14, 15, 15, 16, 16, 17, 18, 19, 20, 21])
    horo.append(dt.datetime(d.year, d.month, d.day, h, R.randint(0, 59)))
horo.sort()

pros_ids = [c['id'] for c in clients.values() if c['pro']]
autres_org = [c['id'] for c in clients.values() if not c['pro'] and c['t'] != 'PA']
part_ids = [c['id'] for c in clients.values() if c['t'] == 'PA' and c['id'] not in (247, 248)]
poids_client = {cid: (9 if cid == 14 else 7 if cid in (7, 19) else 5) for cid in pros_ids}
liste_produits = [pid for pid, p in produits.items()]


def lignes_pour(cid, date, rng):
    c = clients[cid]
    actifs = [pid for pid in liste_produits if not produits[pid]['archive'] or date < dt.datetime(2025, 9, 1)]
    w = [pop[pid] for pid in actifs]
    n = rng.randint(3, 8) if c['pro'] else rng.randint(2, 6) if c['t'] != 'PA' else rng.randint(1, 6)
    choisis = []
    while len(choisis) < n:
        pid = rng.choices(actifs, weights=w)[0]
        if pid not in choisis: choisis.append(pid)
    out = []
    for pid in choisis:
        prix = produits[pid]['prix']
        if c['pro']:
            cible = rng.uniform(380, 1050) * (1.6 if date.month in (8, 9) else 1) * (1.07 if date >= dt.datetime(2025, 11, 1) else 1)
            qte = max(1, int(cible / float(prix)))
            if prix > 300: qte = rng.randint(1, 3)
        elif c['t'] != 'PA':
            qte = max(1, int(rng.uniform(60, 400) / float(prix)))
        else:
            qte = 1 if prix > 60 else rng.randint(1, 4)
        out.append((pid, qte))
    return out


commandes = {}
for i, when in enumerate(horo, start=1):
    rr = R.random()
    if rr < .58:
        cid = R.choices(pros_ids, weights=[poids_client[x] for x in pros_ids])[0]
    elif rr < .70:
        cid = R.choice(autres_org)
    else:
        cid = R.choice(part_ids)
    if cid == 63 and when > dt.datetime(2026, 6, 12):
        cid = R.choice(part_ids)
    c = clients[cid]
    canal = 'WEB' if (c['orig'] == 'BOUTIQUE' and R.random() < .85) or (c['t'] == 'PA' and R.random() < .6) else 'COMPTOIR'
    cond = 'T30' if c['pro'] and R.random() < .8 else 'LIV'
    commandes[i] = dict(id=i, c=cid, d=when, canal=canal, cond=cond, st='LIVREE', lignes=lignes_pour(cid, when, R))
# commandes de l'histoire placées dans l'historique (la première commande du jour visé change de client)
RENTREE = [(31, 160), (21, 1200), (22, 600), (104, 120), (140, 150), (112, 60), (126, 80), (131, 100)]
INJ = [(dt.date(2025, 8, 28), 14, RENTREE), (dt.date(2026, 8, 27), 14, [(p, int(q * 1.1)) for p, q in RENTREE]),
       (dt.date(2026, 7, 10), 52, [(31, 30), (33, 12), (40, 20), (45, 15)]),
       (dt.date(2026, 9, 1), 7, [(21, 600), (22, 300), (140, 80), (126, 40), (104, 60)]),
       (dt.date(2026, 9, 18), 31, [(21, 120), (140, 40), (112, 12), (131, 30)]),
       (dt.date(2026, 10, 7), 19, [(21, 200), (22, 100), (140, 30), (104, 20), (62, 15)]),
       (dt.date(2026, 10, 14), 14, [(31, 40), (104, 40), (141, 6), (62, 20), (33, 6)])]
inj_ids = {}
for jour, cid, lignes in INJ:
    i = min(k for k in commandes if commandes[k]['d'].date() == jour)
    c = commandes[i]
    c.update(c=cid, canal='COMPTOIR', cond='T30', lignes=lignes, d=c['d'].replace(hour=min(c['d'].hour, 9), minute=c['d'].minute if c['d'].hour <= 9 else 30))
    inj_ids[(jour, cid)] = i
# commande du 12/06/2026 : dernière de la pharmacie Ennour
idx = min((i for i in commandes if commandes[i]['d'].date() >= dt.date(2026, 6, 12)), key=lambda i: i)
commandes[idx]['c'] = 63; commandes[idx]['canal'] = 'COMPTOIR'; commandes[idx]['cond'] = 'LIV'
for cid_n, s in STORY_CMD.items():
    cid = s['c']
    if cid is None:
        cid = R.choice(part_ids)
    lignes = s['lignes'] or lignes_pour(cid, s['d'], R)
    commandes[cid_n] = dict(id=cid_n, c=cid, d=s['d'], canal=s['canal'], cond=s['cond'], st=s['st'], lignes=lignes, story=True)
assert sorted(commandes) == list(range(1, 1207))
assert all(commandes[i]['d'] <= commandes[i + 1]['d'] for i in range(1, 1206)), 'ordre chronologique'

# statuts du flux : les commandes récentes de l'historique remplissent les quotas
quotas = {'BROUILLON': 1, 'CONFIRMEE': 4, 'EN_PREPARATION': 2, 'EXPEDIEE': 2}
for i in range(1193, 0, -1):
    c = commandes[i]
    if not any(quotas.values()) or c['d'] < dt.datetime(2026, 10, 24): break
    if c['canal'] == 'COMPTOIR' and quotas['BROUILLON']:
        c['st'] = 'BROUILLON'; quotas['BROUILLON'] -= 1
    elif quotas['CONFIRMEE']:
        c['st'] = 'CONFIRMEE'; quotas['CONFIRMEE'] -= 1
    elif quotas['EN_PREPARATION']:
        c['st'] = 'EN_PREPARATION'; quotas['EN_PREPARATION'] -= 1
    elif quotas['EXPEDIEE']:
        c['st'] = 'EXPEDIEE'; quotas['EXPEDIEE'] -= 1
assert not any(quotas.values()), quotas
annulables = [i for i in range(1, 1150) if commandes[i]['st'] == 'LIVREE' and i not in inj_ids.values()]
for i in R.sample(annulables, 12):
    commandes[i]['st'] = 'ANNULEE'

# ------------------------------------------------------------------ totaux (même calcul que la vue v_commande)
def totaux(cmd):
    c = clients[cmd['c']]
    r = c['r']
    st = sum(D(q_) * produits[p]['prix'] for p, q_ in cmd['lignes'])
    tva_brute = sum(D(q_) * produits[p]['prix'] * D(20) / D(100) for p, q_ in cmd['lignes'])
    frais = cmd.get('frais', D('0'))
    net = r2(st * (100 - r) / D(100)) + frais
    tva = r2(tva_brute * (100 - r) / D(100)) + r2(frais * D('0.20'))
    return st, net, tva, net + tva


for cmd in commandes.values():
    cmd['r'] = clients[cmd['c']]['r']
    cmd['frais'] = D('0')
    if cmd['canal'] == 'WEB' and not clients[cmd['c']]['pro']:
        _, _, _, ttc = totaux(cmd)
        if ttc < 500: cmd['frais'] = D('25.00')
k = commandes[1206]
assert totaux(k)[3] == D('442.80'), totaux(k)
assert totaux(commandes[1205])[3] == D('2501.28')

# ------------------------------------------------------------------ factures et paiements
J = AUJ.date()
factures = []
for cmd in commandes.values():
    if cmd['st'] not in ('EXPEDIEE', 'LIVREE'): continue
    exp = cmd['d'].date() if cmd['canal'] == 'COMPTOIR' and cmd['d'].hour < 12 else cmd['d'].date() + dt.timedelta(days=1)
    if cmd['st'] == 'EXPEDIEE': exp = min(max(exp, J - dt.timedelta(days=3)), J - dt.timedelta(days=1))
    liv = exp + dt.timedelta(days=1 if clients[cmd['c']]['ville'] == 'Safi' else 2)
    if cmd['st'] == 'LIVREE': liv = min(liv, J)
    if cmd['st'] == 'EXPEDIEE': liv = max(liv, J)
    cmd['exp'], cmd['liv'] = exp, liv
    ech = liv if cmd['cond'] == 'LIV' else exp + dt.timedelta(days=30)
    st, net, tva, ttc = totaux(cmd)
    factures.append(dict(cmd=cmd['id'], date=exp, ech=ech, liv=liv, ht=net, tva=tva, ttc=ttc, cond=cmd['cond'], st=cmd['st']))
factures.sort(key=lambda f: (f['date'], f['cmd']))
for n, f in enumerate(factures, start=1):
    f['id'] = n
J = AUJ.date()
t30_passees = [f for f in factures if f['cond'] == 'T30' and f['ech'] < J]
t30_futures = [f for f in factures if f['cond'] == 'T30' and f['ech'] >= J]
# 7 factures en retard : choisies chez les clients de l'histoire et quelques autres
def f_de(cid, apres, avant):
    cands = [f for f in t30_passees if commandes[f['cmd']]['c'] == cid and apres <= f['ech'] <= avant]
    return cands[-1] if cands else None
retard = [f for f in factures if f['cmd'] in (inj_ids[(dt.date(2026, 7, 10), 52)], inj_ids[(dt.date(2026, 9, 1), 7)], inj_ids[(dt.date(2026, 9, 18), 31)])]
assert len(retard) == 3
autres = [f for f in t30_passees if f['ech'] >= dt.date(2026, 10, 6) and f not in retard and commandes[f['cmd']]['c'] not in (14, 27, 101, 7, 31, 52)]
retard += R.sample(autres, 7 - len(retard))
partielles = [next(f for f in reversed(t30_futures) if commandes[f['cmd']]['c'] == 19 and f['date'] < dt.date(2026, 10, 20))]
partielles += R.sample([f for f in t30_futures if commandes[f['cmd']]['c'] not in (14, 19) and f['date'] < dt.date(2026, 10, 25)], 3)
paiements = []
for f in factures:
    cmd = commandes[f['cmd']]
    if f['cond'] == 'LIV':
        if f['st'] == 'LIVREE':
            paiements.append((f['id'], f['liv'], f['ttc'], 'CARTE' if f['id'] % 3 == 0 else 'ESPECES', None, 4))
    elif f in retard:
        continue
    elif f in partielles:
        part = r2(f['ttc'] * D(R.choice([40, 50, 60])) / 100) if commandes[f['cmd']]['c'] != 19 else D('2000.00')
        paiements.append((f['id'], f['date'] + dt.timedelta(days=R.randint(3, 12)), part, 'VIREMENT', f'VIR-{f["id"]:06d}', 4))
    elif f['ech'] < J:
        jour = min(f['date'] + dt.timedelta(days=R.randint(12, 34)), J - dt.timedelta(days=1))
        mode = ('CHEQUE', 'VIREMENT', 'EFFET')[f['id'] % 3]
        ref = f'Chèque n° {4400000 + f["id"]:07d}' if mode == 'CHEQUE' else f'{mode[:3]}-{f["id"]:06d}'
        paiements.append((f['id'], jour, f['ttc'], mode, ref, 4))
    elif R.random() < .15:
        paiements.append((f['id'], f['date'] + dt.timedelta(days=R.randint(2, 8)), f['ttc'], 'VIREMENT', f'VIR-{f["id"]:06d}', 4))
# paiement de ce matin : Cabinet Benjelloun (commande 1199)
f99 = next(f for f in factures if f['cmd'] == 1199)
paiements = [p for p in paiements if p[0] != f99['id']] + [(f99['id'], J, f99['ttc'], 'CHEQUE', 'Chèque n° 0045812', 4)]

# ------------------------------------------------------------------ écriture du fichier
OUT.append('-- Données de démonstration de Comptoir, générées par generer_seed.py (graine 233)')
OUT.append('-- Date de la démonstration : jeudi 5 novembre 2026, 10:42')
OUT.append("SET timezone = 'Africa/Casablanca';")
OUT.append('BEGIN;')
insert('type_client', ['code', 'libelle'], TYPES)
insert('famille', ['code', 'libelle'], FAMILLES)
insert('condition_paiement', ['code', 'libelle'], CONDITIONS)
OUT.append("\n-- équipe : mot de passe de démonstration « comptoir2026 »")
CREES = {1: dt.datetime(2024, 10, 1, 9, 0), 2: dt.datetime(2024, 10, 1, 9, 20), 3: dt.datetime(2024, 10, 1, 9, 25), 4: dt.datetime(2025, 2, 3, 9, 0)}
OUT.append('INSERT INTO utilisateur (id, nom, email, mot_de_passe, role, derniere_connexion, cree_le) VALUES\n' + ',\n'.join(
    f"  ({u[0]}, {q(u[1])}, {q(u[2])}, crypt('comptoir2026', gen_salt('bf', 8)), {q(u[3])}, {q(AUJ - dt.timedelta(minutes=7 * u[0]))}, {q(CREES[u[0]])})" for u in USERS) + ';')
insert('fournisseur', ['id', 'nom', 'ville', 'contact', 'telephone', 'email', 'delai_jours', 'conditions', 'actif', 'cree_le'],
       [(i, n, v, FOURN_INFO.get(i, (None,))[0], f'05 22 00 {i:02d} 00' if a else None,
         ('commandes@' + n.lower().replace(' ', '-').replace('é', 'e') + '.example') if a else None,
         FOURN_INFO.get(i, (None, None))[1], FOURN_INFO.get(i, (None, None, None))[2], a, dt.datetime(2021, 9, 1) + dt.timedelta(days=40 * i))
        for i, (n, v, a) in sorted(FOURN.items())])
# Le prix d'achat HT de chaque produit : ce que Comptoir paie au fournisseur. La marge dépend de la famille
# (les livres laissent peu de marge, la petite fourniture davantage). Un générateur à part : le reste ne bouge pas.
RA = __import__('random').Random(91)
MARGES = {'PA': (60, 68), 'FO': (54, 66), 'BU': (68, 78), 'LI': (72, 82)}  # prix d'achat en % du prix de vente HT
for p in sorted(produits.values(), key=lambda x: x['id']):
    p['achat'] = r2(p['prix'] * D(RA.randint(*MARGES[p['fam']])) / D(100))
insert('produit', ['id', 'designation', 'prix_unitaire', 'prix_achat_ht', 'famille', 'fournisseur_id', 'rayon', 'image', 'stock', 'seuil_alerte', 'retour_prevu', 'archive', 'cree_le'],
       [(p['id'], p['des'], p['prix'], p['achat'], p['fam'], p['four'], p['rayon'], IMAGES.get(p['id']), p['stock'], p['seuil'], p['retour'], p['archive'],
         dt.datetime(2022, 1, 10) + dt.timedelta(days=3 * p['id'])) for p in sorted(produits.values(), key=lambda x: x['id'])])
premiere = {}
for cmd in sorted(commandes.values(), key=lambda x: x['id']):
    premiere.setdefault(cmd['c'], cmd['d'])
rows = []
for c in sorted(clients.values(), key=lambda x: x['id']):
    cree = c['cree'] or min(premiere.get(c['id'], AUJ) - dt.timedelta(days=1), dt.datetime(2024, 10, 1, 9, 0) + dt.timedelta(hours=60 * c['id']))
    if c['id'] == 14: cree = dt.datetime(2024, 10, 7, 10, 0)
    mdp = 'CRYPT' if c['orig'] == 'BOUTIQUE' and c['email'] else None
    rows.append((c['id'], c['nom'], c['rue'], c['cp'], c['ville'], c['t'], c['r'], c['tel'], c['email'], c['ice'], c['pro'], c['plafond'], c['orig'],
                 mdp, c['contact'], c['note'], False, cree))
insert('client', ['id', 'nom', 'rue', 'code_postal', 'ville', 'type_client', 'remise_speciale', 'telephone', 'email', 'ice', 'compte_pro', 'plafond_encours',
                  'origine', 'mot_de_passe', 'contact', 'note', 'archive', 'cree_le'], rows)
OUT.append("UPDATE client SET mot_de_passe = crypt('comptoir2026', gen_salt('bf', 8)) WHERE mot_de_passe = 'CRYPT';")
rows, lrows = [], []
for cmd in sorted(commandes.values(), key=lambda x: x['id']):
    c = clients[cmd['c']]
    adr = (f"{c['rue'] + ', ' if c['rue'] else ''}{c['cp']} {c['ville']}") if cmd['canal'] == 'WEB' else None
    par = None if cmd['canal'] == 'WEB' else 2
    note = {1205: "Livrer à l'économat, entrée par la rue arrière. Appeler M. Ouazzani en arrivant."}.get(cmd['id'])
    prev = None
    if cmd['st'] == 'EXPEDIEE': prev = cmd['liv']
    elif cmd['st'] in ('NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION', 'BROUILLON'): prev = max((cmd['d'] + dt.timedelta(days=3)).date(), J + dt.timedelta(days=2))
    if cmd['id'] == 1205: prev = dt.date(2026, 11, 6)
    if cmd['id'] == 1206: prev = dt.date(2026, 11, 7)
    rows.append((cmd['id'], cmd['d'], cmd['cond'], cmd['c'], cmd['canal'], cmd['st'], cmd['r'], cmd['frais'], adr, prev, note, par))
    for pid, qte in cmd['lignes']:
        prepare = cmd['st'] in ('EXPEDIEE', 'LIVREE') or (cmd['id'] == 1205 and pid != 141)
        lrows.append((cmd['id'], pid, qte, prepare))
insert('commande', ['id', 'date_commande', 'condition', 'client_id', 'canal', 'statut', 'remise_appliquee', 'frais_livraison_ht', 'adresse_livraison',
                    'date_livraison_prevue', 'note', 'cree_par'], rows)
insert('ligne_commande', ['commande_id', 'produit_id', 'quantite', 'prepare'], lrows, chunk=500)
insert('facture', ['id', 'commande_id', 'date_facture', 'date_echeance', 'montant_ht', 'montant_tva', 'montant_ttc'],
       [(f['id'], f['cmd'], f['date'], f['ech'], f['ht'], f['tva'], f['ttc']) for f in factures], chunk=400)
insert('paiement', ['facture_id', 'date_paiement', 'montant', 'mode', 'reference', 'saisi_par'], sorted(paiements, key=lambda p: (p[1], p[0])), chunk=400)

# ------------------------------------------------------------------ approvisionnement
alertes = [p for p in produits.values() if not p['archive'] and p['stock'] < p['seuil']]
assert len(alertes) == 9 and sum(p['stock'] == 0 for p in alertes) == 3, len(alertes)
bcs, blines = [], []
# Chaque mois, Youssef commande à chaque fournisseur ce que la boutique vendra de ses produits ce mois-là,
# arrondi au lot de 5 ou de 10 : les achats suivent les ventes (la rentrée comprise), et la TVA déductible
# des achats reste en rapport avec la TVA collectée sur les ventes.
def jours_paiement(f):
    info = FOURN_INFO.get(f)
    if not info: return 30
    if 'comptant' in info[2]: return 0
    return int(__import__('re').search(r'(\d+) jours', info[2]).group(1))

ventes_mois = {}
for cmd in commandes.values():
    if cmd['st'] not in ('CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE'): continue
    for pid, q_ in cmd['lignes']:
        par_f = ventes_mois.setdefault((cmd['d'].year, cmd['d'].month), {}).setdefault(produits[pid]['four'], {})
        par_f[pid] = par_f.get(pid, 0) + q_
bid = 0
for an, mois in sorted(ventes_mois):
    if (an, mois) >= (AUJ.year, AUJ.month): continue  # novembre : les bons du mois sont écrits à la main ci-dessous
    for rang, (f, ventes) in enumerate(sorted(ventes_mois[(an, mois)].items())):
        bid += 1
        jour = dt.date(an, mois, 1) + dt.timedelta(days=1 + 2 * (rang % 6))
        while jour.weekday() >= 5: jour += dt.timedelta(days=1)
        recu = jour + dt.timedelta(days=FOURN_INFO.get(f, (None, 5))[1])
        paye = recu + dt.timedelta(days=jours_paiement(f))
        stt = 'PAYE' if paye < AUJ.date() else 'RECU'
        bcs.append((bid, f, jour, recu, stt, False, 3, recu, paye if stt == 'PAYE' else None))
        for pid, q_ in sorted(ventes.items()):
            lot = 5 if q_ <= 50 else 10
            qte = max(lot, -(-q_ // lot) * lot)
            blines.append((bid, pid, qte, qte, produits[pid]['achat']))
# Novembre : un bon reçu ce matin, un bon envoyé attendu cet après-midi, trois bons proposés par Nour
B_RECU, B_ENVOYE, B_NOUR = bid + 1, bid + 2, (bid + 3, bid + 4, bid + 5)
NUM = lambda i: f'BC-{i:06d}'
bcs.append((B_RECU, 3, dt.date(2026, 11, 2), dt.date(2026, 11, 5), 'RECU', False, 3, dt.date(2026, 11, 5), None))
for pid, qte in [(31, 120), (22, 200), (21, 300), (33, 60), (34, 40), (36, 40), (52, 80), (62, 80), (24, 120), (23, 60), (25, 40), (26, 30)]:
    blines.append((B_RECU, pid, qte, qte, produits[pid]['achat']))
bcs.append((B_ENVOYE, 5, dt.date(2026, 11, 3), dt.date(2026, 11, 5), 'ENVOYE', False, 3, None, None))
for pid in [p for p in produits.values() if p['four'] == 5 and not p['archive'] and p['rayon'] == 'Agrafage et perforation' and p['id'] != 201][:4]:
    blines.append((B_ENVOYE, pid['id'], pid['seuil'] * 2, 0, pid['achat']))
for bid_n, four in zip(B_NOUR, (3, 5, 11)):
    bcs.append((bid_n, four, AUJ.date(), AUJ.date() + dt.timedelta(days=FOURN_INFO[four][1]), 'BROUILLON', True, 3, None, None))
    for p in [a for a in alertes if a['four'] == four]:
        blines.append((bid_n, p['id'], p['seuil'] * 3 - p['stock'], 0, p['achat']))
insert('bon_commande', ['id', 'fournisseur_id', 'date_bon', 'date_reception_prevue', 'statut', 'propose_par_nour', 'cree_par', 'date_reception', 'date_paiement'], bcs)
insert('ligne_bon_commande', ['bon_id', 'produit_id', 'quantite', 'quantite_recue', 'prix_achat_ht'], blines, chunk=500)

# ------------------------------------------------------------------ mouvements de stock (30 derniers jours)
mv = []
debut_mv = AUJ - dt.timedelta(days=30)
for cmd in sorted(commandes.values(), key=lambda x: x['d']):
    if cmd['st'] in ('EXPEDIEE', 'LIVREE') and dt.datetime.combine(cmd['exp'], dt.time(17, 30)) >= debut_mv:
        for pid, qte in cmd['lignes']:
            mv.append((pid, dt.datetime.combine(cmd['exp'], dt.time(17, 30)), 'SORTIE', -qte, f'Com-{cmd["id"]:06d}', 3))
    elif cmd['st'] in ('CONFIRMEE', 'EN_PREPARATION'):
        for pid, qte in cmd['lignes']:
            mv.append((pid, cmd['d'] + dt.timedelta(minutes=6), 'RESERVATION', -qte, f'Com-{cmd["id"]:06d}', 2))
for b in blines:
    if b[0] == B_RECU:
        mv.append((b[1], dt.datetime(2026, 11, 5, 9, 58), 'ENTREE', b[2], NUM(B_RECU), 3))
# Les réceptions des 30 derniers jours entrent aussi dans l'historique des mouvements
recus = {b[0]: b[7] for b in bcs if b[7] and b[0] != B_RECU and dt.datetime.combine(b[7], dt.time(9, 40)) >= debut_mv}
for b in blines:
    if b[0] in recus:
        mv.append((b[1], dt.datetime.combine(recus[b[0]], dt.time(9, 40)), 'ENTREE', b[3], NUM(b[0]), 3))
mv.append((38, dt.datetime(2026, 11, 5, 8, 15), 'AJUSTEMENT', -2, 'Inventaire, feuilles abîmées', 3))
mv.sort(key=lambda m: m[1])
insert('mouvement_stock', ['produit_id', 'date_mouvement', 'type', 'quantite', 'document', 'utilisateur_id'], mv, chunk=400)

# ------------------------------------------------------------------ listes de la boutique
listes = [(1, 248, 'Liste de Yasmine', '1re année collège', 'PHOTO', 1206, dt.datetime(2026, 11, 5, 9, 12)),
          (2, 248, "Liste d'Adam", 'CE2', 'SAISIE', None, dt.datetime(2026, 11, 5, 10, 31)),
          (3, None, 'Classe de 30 élèves', 'Proposition de Nour', 'NOUR', None, dt.datetime(2026, 11, 5, 10, 40))]
textes = ['8 cahiers 96 pages grands carreaux', '4 cahiers 192 pages grands carreaux', '1 boîte de crayons de couleur (24)', '1 calculatrice collège',
          '1 lot de protège-cahiers', '1 lot de stylos bleus', '1 lot de surligneurs', '1 règle plate 30 cm', '1 lot de colle en bâton']
lignes_l = [(1, i + 1, t, pid, qte) for i, (t, (pid, qte)) in enumerate(zip(textes, L_YASMINE))]
lignes_l.append((1, 10, '1 compas de précision', None, 1))
adam = [('6 cahiers 48 pages', next(p['id'] for p in produits.values() if p['des'] == 'Cahier 48 pages grands carreaux'), 6),
        ('1 trousse garnie', next(p['id'] for p in produits.values() if p['des'] == 'Trousse garnie'), 1),
        ('1 ardoise blanche', next(p['id'] for p in produits.values() if p['des'] == 'Ardoise blanche'), 1),
        ('1 boîte de feutres', next(p['id'] for p in produits.values() if p['des'] == 'Feutres de coloriage, boîte de 24'), 1),
        ('1 gourde', None, 1), ('1 tablier de peinture', None, 1)]
lignes_l += [(2, i + 1, t, pid, qte) for i, (t, pid, qte) in enumerate(adam)]
lignes_l += [(3, 1, '2 cahiers par élève', 21, 60), (3, 2, 'des stylos', 141, 3), (3, 3, 'papier pour la photocopieuse', 31, 2)]
insert('liste', ['id', 'client_id', 'titre', 'sous_titre', 'source', 'commande_id', 'cree_le'], listes)
insert('ligne_liste', ['liste_id', 'position', 'texte_saisi', 'produit_id', 'quantite'], lignes_l)

# ------------------------------------------------------------------ demandes pro, Nour, journal, exports, paramètres
insert('demande_pro', ['date_demande', 'type_etablissement', 'raison_sociale', 'ice', 'ville', 'contact', 'fonction', 'telephone', 'email', 'volume_annuel', 'message', 'statut', 'client_id'], [
    (dt.datetime(2025, 8, 18, 11, 0), 'École', 'Collège Al Massira', clients[7]['ice'], 'Safi', 'Rachida Benali', 'Intendante', '05 12 34 00 07', 'intendance@al-massira.example', '20 000 à 100 000 MAD', 'Commandes de rentrée et livraisons groupées.', 'ACCEPTEE', 7),
    (dt.datetime(2026, 10, 29, 15, 20), 'Entreprise', 'Société Atlas Transit', None, 'Safi', 'Yassine Kabbaj', 'Gérant', '05 12 34 99 01', 'gerance@atlas-transit.example', 'Moins de 20 000 MAD', None, 'REFUSEE', None),
    (dt.datetime(2026, 11, 4, 18, 2), 'École', 'École primaire Al Wafae', '002233445000012', 'Safi', 'Mounia Tazi', 'Directrice', '05 12 34 99 02', 'direction@al-wafae.example', '20 000 à 100 000 MAD', 'Listes de 6 classes pour janvier.', 'NOUVELLE', None)])
roles = ['VISITEUR', 'CLIENT', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE', 'ADMIN']
perms = {'chercher_produits': [1, 1, 1, 1, 1, 1], 'remplir_liste': [1, 1, 1, 0, 0, 1], 'creer_brouillon_commande': [0, 0, 1, 0, 0, 1],
         'preparer_bon_approvisionnement': [0, 0, 0, 1, 0, 1], 'preparer_paiement': [0, 0, 0, 0, 1, 1], 'envoyer_relance': [0, 0, 1, 0, 1, 1]}
insert('nour_permission', ['role', 'action', 'autorise'], [(r, a, bool(v[i])) for a, v in perms.items() for i, r in enumerate(roles)])
json_bons = '{"bons": [' + ', '.join(f'"{NUM(i)}"' for i in B_NOUR) + ']}'
insert('nour_action', ['date_action', 'role', 'utilisateur_id', 'client_id', 'demande', 'outil', 'arguments', 'statut', 'resultat'], [
    (dt.datetime(2026, 11, 5, 8, 12), 'MAGASINIER', 3, None, 'Contrôle automatique du stock', 'signaler_alertes', '{"produits": [215, 201]}', 'CONFIRMEE', '2 produits passés sous le seuil'),
    (dt.datetime(2026, 11, 5, 9, 12), 'CLIENT', None, 248, 'Photo de la liste de Yasmine, 1re année collège', 'remplir_liste', '{"liste": 1, "lignes": 10}', 'CONFIRMEE', '9 produits trouvés sur 10'),
    (dt.datetime(2026, 11, 5, 10, 36), 'MAGASINIER', 3, None, "Qu'est-ce qui est en rupture ou presque ?", 'preparer_bon_approvisionnement', json_bons, 'PROPOSEE', None),
    (dt.datetime(2026, 11, 5, 10, 40), 'VISITEUR', None, None, 'Il me faut de quoi équiper une classe de 30 élèves', 'remplir_liste', '{"liste": 3}', 'PROPOSEE', None)])
# L'historique de chaque commande : qui l'a reçue, confirmée, préparée, expédiée, livrée, et quand.
# La fiche de la commande (Historique) et la frise du suivi client relisent ces lignes.
# Un générateur à part (RJ) : le reste des données ne bouge pas.
RJ = __import__('random').Random(77)
FIN = AUJ - dt.timedelta(minutes=3)
FAC = {f['cmd']: f for f in factures}

def ouvre(t):
    """Une action d'équipe se fait aux heures d'ouverture : le soir, elle attend le lendemain 8 h."""
    if t.hour >= 19: t = dt.datetime.combine(t.date() + dt.timedelta(days=1), dt.time(8, RJ.randint(2, 25)))
    elif t.hour < 8: t = dt.datetime.combine(t.date(), dt.time(8, RJ.randint(2, 25)))
    return t

def montant(x):
    return f"{x:,.2f}".replace(',', ' ').replace('.', ',')

hist = []
for cmd in sorted(commandes.values(), key=lambda x: x['id']):
    if cmd['id'] in (1205, 1206): continue  # écrites à la main ci-dessous
    n, cl, d0, web = f"Com-{cmd['id']:06d}", clients[cmd['c']], cmd['d'], cmd['canal'] == 'WEB'
    if cmd['st'] == 'BROUILLON':
        hist.append((d0, 2, 'Sara', 'a enregistré un brouillon', 'commande', n, cl['nom'])); continue
    hist.append((d0, None, 'Boutique', 'a reçu une commande web', 'commande', n, cl['nom']) if web else (d0, 2, 'Sara', 'a créé la commande au comptoir', 'commande', n, cl['nom']))
    if cmd['st'] == 'NOUVELLE': continue
    if cmd['st'] == 'ANNULEE':
        quand = min(ouvre(d0 + dt.timedelta(minutes=RJ.randint(40, 1500))), FIN)
        hist.append((quand, None, 'Boutique', 'a annulé la commande', 'commande', n, 'à la demande du client') if web and RJ.random() < .5
                    else (quand, 2, 'Sara', 'a annulé la commande', 'commande', n, None))
        continue
    articles = sum(q_ for _, q_ in cmd['lignes'])
    conf = min(ouvre(d0 + dt.timedelta(minutes=RJ.randint(25, 170) if web else RJ.randint(2, 9))), FIN)
    hist.append((conf, 2, 'Sara', 'a confirmé la commande', 'commande', n, f'{articles} articles réservés en stock'))
    if cmd['st'] == 'CONFIRMEE': continue
    prep = dt.datetime.combine(cmd['exp'], dt.time(8, RJ.randint(30, 59))) if 'exp' in cmd else ouvre(conf + dt.timedelta(minutes=RJ.randint(30, 240)))
    prep = min(max(prep, conf + dt.timedelta(minutes=10)), FIN)
    hist.append((prep, 3, 'Youssef', 'a passé la commande en préparation', 'commande', n, None))
    if cmd['st'] == 'EN_PREPARATION': continue
    expd = max(dt.datetime.combine(cmd['exp'], dt.time(16, RJ.randint(30, 59))), prep + dt.timedelta(minutes=30))
    f = FAC[cmd['id']]
    hist.append((expd, 3, 'Youssef', 'a expédié la commande', 'commande', n, f"facture Fac-{f['id']:06d}, {montant(f['ttc'])} MAD"))
    if cmd['st'] == 'LIVREE':
        livd = max(dt.datetime.combine(cmd['liv'], dt.time(RJ.randint(10, 16), RJ.randint(0, 59))), expd + dt.timedelta(hours=2))
        hist.append((min(livd, FIN), 3, 'Youssef', 'a noté la commande livrée', 'commande', n, None))
assert all(h[0] <= AUJ for h in hist)
insert('journal', ['date_action', 'utilisateur_id', 'acteur', 'action', 'entite', 'entite_code', 'details'], sorted(hist, key=lambda h: h[0]), chunk=500)
insert('journal', ['date_action', 'utilisateur_id', 'acteur', 'action', 'entite', 'entite_code', 'details'], [
    (dt.datetime(2026, 11, 4, 9, 14), 2, 'Sara', 'a créé la commande au comptoir', 'commande', 'Com-001205', 'Lycée Ibn Khaldoun'),
    (dt.datetime(2026, 11, 4, 9, 16), None, 'Système', 'a appliqué la remise client de 10 %', 'commande', 'Com-001205', 'Secteur public'),
    (dt.datetime(2026, 11, 4, 9, 20), 2, 'Sara', 'a confirmé la commande', 'commande', 'Com-001205', '59 articles réservés en stock'),
    (dt.datetime(2026, 11, 5, 8, 12), None, 'Nour', 'a signalé 2 produits sous le seuil', 'stock', None, 'Calculatrice collège, Agrafeuse 24/6'),
    (dt.datetime(2026, 11, 5, 8, 15), 3, 'Youssef', 'a ajusté le stock', 'produit', 'Pr-000038', '2 paquets abîmés'),
    (dt.datetime(2026, 11, 5, 8, 40), 3, 'Youssef', 'a passé la commande en préparation', 'commande', 'Com-001205', None),
    (dt.datetime(2026, 11, 5, 8, 52), 1, 'Mehdi', 's\'est connecté', 'session', None, None),
    (dt.datetime(2026, 11, 5, 9, 31), 4, 'Nadia', 'a enregistré un paiement', 'facture', None, 'Cabinet Benjelloun, chèque'),
    (dt.datetime(2026, 11, 5, 9, 58), 3, 'Youssef', 'a réceptionné le bon', 'bon_commande', NUM(B_RECU), '12 produits entrés en stock'),
    (dt.datetime(2026, 11, 5, 10, 24), None, 'Boutique', 'a reçu une commande web', 'commande', 'Com-001206', 'Karim El Idrissi'),
    (dt.datetime(2026, 11, 5, 10, 36), 3, 'Youssef', 'a interrogé Nour sur le stock', 'nour', None, '3 bons de commande proposés'),
])
insert('export', ['date_export', 'utilisateur_id', 'jeu', 'format', 'periode', 'nb_lignes', 'planifie'], [
    (dt.datetime(2026, 10, 1, 7, 0), 4, 'factures', 'XLSX', 'septembre 2026', 0, True), (dt.datetime(2026, 11, 1, 7, 0), 4, 'factures', 'XLSX', 'octobre 2026', 0, True),
    (dt.datetime(2026, 11, 2, 16, 40), 2, 'clients', 'CSV', 'tous', 248, False), (dt.datetime(2026, 11, 4, 18, 10), 1, 'commandes', 'CSV', 'octobre 2026', 0, False),
    (dt.datetime(2026, 11, 5, 8, 30), 3, 'stock', 'PDF', 'inventaire du jour', 248, False)])
insert('parametre', ['cle', 'valeur'], [('aujourdhui', '2026-11-05'), ('entreprise_nom', 'Comptoir SARL'), ('entreprise_adresse', '12, avenue des Artisans, 46000 Safi'),
    ('entreprise_ice', '002345678000071'), ('entreprise_if', '40123456'), ('entreprise_rc', 'Safi 12345'), ('taux_tva', '20'), ('frais_livraison_ht', '25.00'),
    ('livraison_offerte_des_ttc', '500.00'), ('delai_t30_jours', '30'), ('nour_actif', 'true'), ('nour_ton', 'CHALEUREUX'), ('nour_langues', 'fr,ar,en,darija')])
OUT.append("-- L'horloge de la démonstration démarre maintenant, à 10 h 45 le 5 novembre (juste après les dernières données)")
OUT.append("INSERT INTO parametre (cle, valeur) VALUES ('horloge_depart', now()::text);")

# ------------------------------------------------------------------ gestion complète : avoirs, inventaires, e-mails, notifications
OUT.append("\n-- équipe : téléphones et préférences")
OUT.append("""UPDATE utilisateur SET telephone = '06 12 34 00 0' || id,
  preferences = CASE role WHEN 'COMMERCIAL' THEN '{"email": ["COMMANDE", "DEMANDE_PRO"]}' WHEN 'MAGASINIER' THEN '{"email": ["STOCK"]}'
                          WHEN 'COMPTABLE' THEN '{"email": ["FACTURE"]}' ELSE '{"email": ["DEMANDE_PRO", "SYSTEME"]}' END::jsonb;""")


def lignes_avoir(cmd, choix):
    r = commandes[cmd]['r']
    out = []
    for pid, qte, stock in choix:
        pu = r2(produits[pid]['prix'] * (100 - r) / D(100))
        out.append((pid, qte, pu, stock))
    ht = sum(D(q_) * pu for _, q_, pu, _ in out)
    return out, r2(ht), r2(ht * D('0.20'))


f_lycee = next(f for f in factures if f['cmd'] == inj_ids[(dt.date(2026, 8, 27), 14)])
f_part = next(f for f in factures if f['st'] == 'LIVREE' and dt.date(2026, 10, 15) <= f['date'] <= dt.date(2026, 10, 25)
              and clients[commandes[f['cmd']]['c']]['t'] == 'PA' and len(commandes[f['cmd']]['lignes']) >= 2)
avoirs, lav = [], []
for aid, (f, choix, motif, com, remb, jour) in enumerate([
        (f_lycee, [(22, 10, False)], 'CASSE', "10 cahiers abîmés pendant le transport, constatés à la livraison.", 'VIREMENT', dt.date(2026, 9, 3)),
        (f_part, [(max(commandes[f_part['cmd']]['lignes'], key=lambda l: produits[l[0]]['prix'])[0], 1, True)], 'RETOUR', "Article rapporté en boutique, emballage intact.", 'ESPECES', f_part['date'] + dt.timedelta(days=6))], start=1):
    ls, ht, tva = lignes_avoir(f['cmd'], choix)
    avoirs.append((aid, f['id'], jour, motif, com, ht, tva, ht + tva, remb, 4 if motif == 'CASSE' else 2, dt.datetime.combine(jour, dt.time(11, 20))))
    lav += [(aid, pid, q_, pu, D(20), st_) for pid, q_, pu, st_ in ls]
insert('avoir', ['id', 'facture_id', 'date_avoir', 'motif', 'commentaire', 'montant_ht', 'montant_tva', 'montant_ttc', 'remboursement', 'cree_par', 'cree_le'], avoirs)
insert('ligne_avoir', ['avoir_id', 'produit_id', 'quantite', 'prix_unitaire_ht', 'taux_tva', 'remis_en_stock'], lav)
mv_av = [(pid, dt.datetime.combine(next(a for a in avoirs if a[0] == aid)[2], dt.time(11, 25)), 'RETOUR', q_, f'Av-{aid:06d}', 3) for aid, pid, q_, pu, _tva, st_ in lav if st_]
insert('mouvement_stock', ['produit_id', 'date_mouvement', 'type', 'quantite', 'document', 'utilisateur_id'], mv_av)

# inventaires : deux validés cet été, celui du rayon Papier en cours ce matin
inv, linv, mv_inv = [], [], []
ECARTS = {1: {140: -3, 112: 1}, 2: {21: -12, 26: -1}, 3: {31: -2, 36: 2, 34: -5}}
for iid, rayon, ouvert, valide in [(1, 'Écriture', dt.datetime(2026, 7, 3, 8, 0), dt.datetime(2026, 7, 3, 11, 40)),
                                   (2, 'Cahiers', dt.datetime(2026, 8, 20, 8, 0), dt.datetime(2026, 8, 20, 12, 15)),
                                   (3, 'Papier', dt.datetime(2026, 11, 5, 8, 0), None)]:
    inv.append((iid, rayon, 'VALIDE' if valide else 'EN_COURS', ouvert, valide, 3))
    prods = sorted((p for p in produits.values() if p['rayon'] == rayon and not p['archive']), key=lambda x: (x['id'] not in ECARTS[iid], x['id']))
    for k, pr in enumerate(prods):
        ecart = ECARTS[iid].get(pr['id'], 0)
        compte = None if (iid == 3 and k >= 15) else max(pr['stock'] + ecart, 0)
        linv.append((iid, pr['id'], pr['stock'], compte))
        if valide and ecart:
            mv_inv.append((pr['id'], valide, 'AJUSTEMENT', ecart, f'Inv-{iid:04d}', 3))
insert('inventaire', ['id', 'rayon', 'statut', 'ouvert_le', 'valide_le', 'cree_par'], inv)
insert('ligne_inventaire', ['inventaire_id', 'produit_id', 'stock_theorique', 'stock_compte'], linv)
insert('mouvement_stock', ['produit_id', 'date_mouvement', 'type', 'quantite', 'document', 'utilisateur_id'], mv_inv)


def gabarit(titre, corps, action=None):
    """Même gabarit que serveur/src/services/emails.js."""
    bouton = (f'<p style="margin:28px 0 8px"><a href="{action[1]}" style="display:inline-block;padding:12px 22px;border-radius:999px;'
              f'background:#1C2B4B;color:#ffffff;text-decoration:none;font-weight:600">{action[0]}</a></p>') if action else ''
    return ('<div style="background:#E8EEF0;padding:32px 16px;font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#1C2B4B">'
            '<div style="max-width:560px;margin:0 auto;background:#FBFDFD;border-radius:18px;padding:32px 34px">'
            '<p style="margin:0 0 22px;font-weight:700;font-size:16px">Comptoir</p>'
            f'<h1 style="margin:0 0 14px;font-size:22px;line-height:1.25">{titre}</h1>{corps}{bouton}'
            '<p style="margin:28px 0 0;font-size:12px;color:#566778">Comptoir SARL, 12 avenue des Artisans, 46000 Safi. 05 12 34 56 78.</p>'
            '</div></div>')


def para(t):
    return f'<p style="margin:0 0 12px;font-size:15px;line-height:1.55">{t}</p>'


num_fac = lambda cmd: f"Fac-{next(f['id'] for f in factures if f['cmd'] == cmd):06d}"
f_atlas = next(f for f in retard if commandes[f['cmd']]['c'] == 52)
mails = [
    (dt.datetime(2026, 11, 2, 12, 5), 'hamza.lahlou@example.com', 'Bienvenue chez Comptoir', 'BIENVENUE',
     gabarit('Bienvenue, Hamza', para('Votre compte est prêt. Vous pouvez enregistrer vos listes, suivre vos commandes et retrouver vos factures.'), ('Voir mon espace', '#')), None),
    (dt.datetime(2026, 11, 3, 20, 14), 'fatima.alaoui@example.com', 'Choisir un nouveau mot de passe', 'MOT_DE_PASSE',
     gabarit('Mot de passe oublié', para('Vous avez demandé à changer votre mot de passe. Le lien reste valable une heure.') + para("Si ce n'est pas vous, ignorez cet e-mail : rien ne change."), ('Choisir un mot de passe', '#')), None),
    (dt.datetime(2026, 11, 4, 9, 5), 'compta@imprimerie-atlas.example', f"Relance : facture {f_atlas['id']:06d} en retard".replace(f"{f_atlas['id']:06d}", f"Fac-{f_atlas['id']:06d}"), 'RELANCE',
     gabarit('Une facture attend votre règlement', para(f"La facture Fac-{f_atlas['id']:06d} de {str(f_atlas['ttc']).replace('.', ',')} MAD est arrivée à échéance le {f_atlas['ech'].strftime('%d/%m/%Y')}.") + para('Merci de nous faire parvenir votre règlement, ou de nous appeler si quelque chose ne va pas.'), ('Voir la facture', '#')), f"Fac-{f_atlas['id']:06d}"),
    (dt.datetime(2026, 11, 4, 17, 35), 'contact@al-amal.example', 'Votre commande Com-001200 est en route', 'EXPEDITION',
     gabarit('Votre commande est en route', para('La commande Com-001200 a quitté Safi ce soir. Livraison prévue le vendredi 6 novembre à Marrakech.'), ('Suivre la livraison', '#')), 'Com-001200'),
    (dt.datetime(2026, 11, 4, 18, 3), 'direction@al-wafae.example', 'Nous avons bien reçu votre demande', 'DEMANDE_PRO',
     gabarit('Merci, nous revenons vers vous', para("Votre demande de compte professionnel pour l'École primaire Al Wafae est bien arrivée. Sara vous appelle sous deux jours ouvrés.")), None),
    (dt.datetime(2026, 11, 5, 9, 31), 'cabinet@benjelloun.example', f'Reçu de paiement, facture {num_fac(1199)}', 'RECU_PAIEMENT',
     gabarit('Paiement bien reçu', para(f"Nous avons reçu votre chèque n° 0045812 pour la facture {num_fac(1199)}.") + para('Merci de votre confiance.'), ('Télécharger la facture', '#')), num_fac(1199)),
    (dt.datetime(2026, 11, 5, 10, 24), 'karim@example.com', 'Votre commande Com-001206 est bien reçue', 'CONFIRMATION_COMMANDE',
     gabarit('Merci Karim, votre commande est reçue', para('Commande Com-001206, 19 articles, liste de Yasmine.') + para('Total : <b>442,80 MAD</b>, à payer à la livraison.') + para("Nous la confirmons dans la matinée. Livraison prévue le samedi 7 novembre à Rabat."), ('Suivre ma commande', '#')), 'Com-001206'),
]
insert('email', ['date_envoi', 'destinataire', 'sujet', 'modele', 'html', 'entite_code'], [(a, b, c, d, e, f) for a, b, c, d, e, f in mails])

nb_retard = len(retard)
notifs = [
    (dt.datetime(2026, 11, 4, 7, 58), 'COMMERCIAL', 'COMMANDE', 'Nouvelle commande web Com-001203', 'Fatima Zahra Alaoui, Casablanca', '/equipe/commandes/Com-001203'),
    (dt.datetime(2026, 11, 4, 8, 41), 'COMMERCIAL', 'COMMANDE', 'Nouvelle commande web Com-001204', 'Dr Amina Tazi, Fès', '/equipe/commandes/Com-001204'),
    (dt.datetime(2026, 11, 4, 18, 2), None, 'DEMANDE_PRO', 'Demande de compte professionnel', 'École primaire Al Wafae, Safi', '/equipe/clients/nouveau?demande=3'),
    (dt.datetime(2026, 11, 5, 7, 0), 'COMPTABLE', 'FACTURE', f'{nb_retard} factures en retard', 'La plus ancienne : Imprimerie Atlas, 88 jours', '/equipe/factures?statut=EN_RETARD'),
    (dt.datetime(2026, 11, 5, 8, 12), 'MAGASINIER', 'STOCK', '2 produits sous le seuil', 'Calculatrice collège, Agrafeuse 24/6', '/equipe/stock'),
    (dt.datetime(2026, 11, 5, 9, 0), 'MAGASINIER', 'STOCK', "Réception attendue aujourd'hui", f'{NUM(B_ENVOYE)}, Bureau Plus Distribution', '/equipe/approvisionnements'),
    (dt.datetime(2026, 11, 5, 10, 24), 'COMMERCIAL', 'COMMANDE', 'Nouvelle commande web Com-001206', 'Karim El Idrissi, Rabat, 442,80 MAD', '/equipe/commandes/Com-001206'),
    (dt.datetime(2026, 11, 5, 10, 36), 'MAGASINIER', 'NOUR', 'Nour a préparé 3 bons de commande', 'À valider avant envoi aux fournisseurs', '/equipe/stock'),
]
# Trois personnes attendent le retour d'un produit en rupture (bouton « M'avertir » de la boutique)
insert('alerte_retour', ['produit_id', 'email', 'cree_le'], [
    (38, 'salma.idrissi@example.com', dt.datetime(2026, 11, 2, 19, 40)), (38, 'ecole.annour@example.com', dt.datetime(2026, 11, 4, 8, 15)),
    (303, 'h.bennani@example.com', dt.datetime(2026, 11, 3, 21, 5))])
insert('notification', ['id', 'date_notif', 'role', 'type', 'titre', 'texte', 'lien'], [(i, *n) for i, n in enumerate(notifs, start=1)])
insert('notification_lue', ['notification_id', 'utilisateur_id', 'lue_le'], [(1, 2, dt.datetime(2026, 11, 4, 8, 2)), (2, 2, dt.datetime(2026, 11, 4, 8, 50)),
                                                                             (3, 1, dt.datetime(2026, 11, 4, 18, 30)), (4, 4, dt.datetime(2026, 11, 5, 8, 55))])
OUT.append("\n-- compléments de la démonstration")
OUT.append("UPDATE export e SET nb_lignes = (SELECT count(*) FROM facture f WHERE to_char(f.date_facture, 'YYYY-MM') = CASE e.periode WHEN 'septembre 2026' THEN '2026-09' ELSE '2026-10' END) WHERE jeu = 'factures';")
OUT.append("UPDATE export SET nb_lignes = (SELECT count(*) FROM commande WHERE date_commande >= '2026-10-01' AND date_commande < '2026-11-01') WHERE jeu = 'commandes';")
OUT.append("UPDATE journal SET entite_code = (SELECT f.numero FROM facture f WHERE f.commande_id = 1199) WHERE action = 'a enregistré un paiement';")
for t, col in [('fournisseur', 'id'), ('client', 'id'), ('produit', 'id'), ('utilisateur', 'id'), ('commande', 'id'), ('facture', 'id'), ('paiement', 'id'),
               ('mouvement_stock', 'id'), ('bon_commande', 'id'), ('liste', 'id'), ('ligne_liste', 'id'), ('demande_pro', 'id'), ('nour_action', 'id'),
               ('journal', 'id'), ('export', 'id'), ('avoir', 'id'), ('inventaire', 'id'), ('email', 'id'), ('notification', 'id'), ('alerte_retour', 'id')]:
    OUT.append(f"SELECT setval(pg_get_serial_sequence('{t}', '{col}'), (SELECT max({col}) FROM {t}));")
OUT.append('COMMIT;')
pathlib.Path(__file__).with_name('seed.sql').write_text('\n'.join(OUT) + '\n')
ventes = {}
for cmd in commandes.values():
    if cmd['st'] in ('CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE'):
        k = cmd['d'].strftime('%Y-%m'); ventes[k] = ventes.get(k, 0) + float(totaux(cmd)[1])
y1 = sum(v for k, v in ventes.items() if '2024-11' <= k <= '2025-10'); y2 = sum(v for k, v in ventes.items() if '2025-11' <= k <= '2026-10')
print('mois', ' '.join(f'{k[2:]}:{v/1000:.0f}' for k, v in sorted(ventes.items())))
print(f'12 mois {y2:,.0f}  an passé {y1:,.0f}  évolution {100*(y2/y1-1):+.1f} %  min {min(v for k, v in ventes.items() if k < "2026-11")/1000:.0f}k')
print('commandes', len(commandes), 'factures', len(factures), 'paiements', len(paiements), 'lignes', len(lrows), 'mouvements', len(mv))
