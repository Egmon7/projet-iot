# Le livre de référence

- **Titre** : *Fundamentals of Distributed Object Systems: The CORBA Perspective*
- **Auteurs** : Zahir Tari et Omran Bukhres
- **Éditeur** : Wiley, 2001
- **DOI** : [10.1002/0471200646](https://onlinelibrary.wiley.com/doi/book/10.1002/0471200646)

## Contexte

Le livre explique comment construire un système réparti à partir d'objets qui communiquent par le réseau. Il prend comme exemple **CORBA**, une norme des années 1990-2000 qui définit :

- un **bus de communication** (l'ORB), qui fait passer les appels d'une machine à l'autre ;
- un **langage de contrat** (l'IDL), qui décrit ce que chaque objet sait faire ;
- des **services communs** dont tout système réparti a besoin : nommage, recherche de services, événements, transactions, cache, requêtes.

Le livre part des notions générales sur les systèmes répartis, présente ensuite le fonctionnement interne de CORBA, puis décrit un à un ses principaux services.

## Les chapitres



1. **Introduction to Distributed Systems** (p. 1-31) : ce qu'est un système réparti (transparence, pannes, cohérence).
2. **Introduction to CORBA** (p. 32-63) : l'architecture CORBA (ORB, IDL, souches clientes et squelettes serveurs).
3. **CORBA Programming** (p. 64-126) : écrire un client et un serveur CORBA.
4. **Object Adaptors** (p. 127-161) : le relais entre une requête qui arrive et l'objet qui la traite.
5. **CORBA Interoperability** (p. 162-182) : faire dialoguer des systèmes différents (GIOP, IIOP).
6. **CORBA Caching** (p. 183-210) : garder des copies locales et vérifier qu'elles sont à jour.
7. **Naming Service** (p. 211-231) : retrouver un objet à partir de son nom.
8. **Trading Object Service** (p. 232-276) : choisir un service selon ses caractéristiques.
9. **Event Service** (p. 277-315) : prévenir les autres d'un événement (modes push et pull).
10. **Object Transaction Service** (p. 316-341) : opérations « tout ou rien » réparties sur plusieurs machines.
11. **Object Query Service** (p. 342-369) : interroger des collections d'objets.

Suivent les références (p. 371-376) et l'index.

> Les résumés des chapitres viennent de connaissances générales sur CORBA, pas d'une lecture du livre : à vérifier avec son texte.
